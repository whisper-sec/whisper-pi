// SPDX-License-Identifier: MIT
// Copyright (c) 2026 viaGraph B.V. (Whisper Security)
//
// whisper-pi - a native Pi extension that bridges the `whisper mcp` server into Pi.
//
// Pi loads this module's default export as an ExtensionFactory at session start. The factory
// spawns the public `whisper` CLI's stdio MCP server (`whisper mcp`), lists its tools over MCP,
// and registers each one with Pi via `pi.registerTool` - so the agent gets the exact same tool
// surface Whisper exposes in every other framework, with no separate MCP bridge to install.
//
// Two-tier by design (Postel's Law): the key is OPTIONAL. `whisper mcp` advertises the keyless
// tools (whisper_verify, whisper_rdap) to everyone; with a Whisper API key on the CLI
// (WHISPER_API_KEY in the environment, or `whisper login`) it additionally advertises the control
// plane (register / list / policy / logs / revoke / egress_config). This extension simply
// registers whatever the server lists, so the surface tracks the key state automatically.
//
// Prerequisite: the `whisper` CLI on PATH - curl -fsSL https://get.whisper.online | sh
// The extension fails OPEN: if the CLI is missing or the server cannot start, it registers no
// tools and never breaks Pi's startup.

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { Type } from "typebox";

/** @param {import("@earendil-works/pi-coding-agent").ExtensionAPI} pi */
export default async function whisperPi(pi) {
  let client;
  try {
    const transport = new StdioClientTransport({
      command: "whisper",
      args: ["mcp"],
      stderr: "ignore",
      // Forward the user's environment so the CLI resolves on PATH, finds its `whisper login`
      // key file via HOME, and picks up WHISPER_API_KEY if set. The MCP SDK's stdio transport
      // otherwise passes only a minimal default env, which would strand the keyed tier.
      env: { ...process.env },
    });
    client = new Client({ name: "whisper-pi", version: "0.1.2" });
    await client.connect(transport);
  } catch (err) {
    // Fail open: whisper CLI missing or the MCP server failed to start.
    console.warn(
      `whisper-pi: could not start \`whisper mcp\` (${err?.message ?? err}). ` +
        `Install the CLI: curl -fsSL https://get.whisper.online | sh`,
    );
    return;
  }

  let tools = [];
  try {
    ({ tools = [] } = await client.listTools());
  } catch (err) {
    console.warn(`whisper-pi: could not list tools (${err?.message ?? err}).`);
    try {
      await client.close();
    } catch {
      /* ignore */
    }
    return;
  }

  for (const tool of tools) {
    pi.registerTool({
      name: tool.name,
      label: tool.title ?? tool.name,
      description: tool.description ?? "",
      // Wrap the MCP tool's JSON Schema as a Pi parameter schema. Same bridge the Pi MCP
      // community adapter uses; the server's own schema is the single source of truth.
      parameters: Type.Unsafe(tool.inputSchema ?? { type: "object" }),
      async execute(_toolCallId, params) {
        const result = await client.callTool({
          name: tool.name,
          arguments: params ?? {},
        });
        const content = (result.content ?? []).map((c) =>
          c?.type === "text"
            ? { type: "text", text: c.text ?? "" }
            : { type: "text", text: JSON.stringify(c) },
        );
        return {
          content: content.length
            ? content
            : [{ type: "text", text: result.isError ? "(error)" : "" }],
          details: result,
        };
      },
    });
  }

  // Tidy up the child MCP server when the Pi session ends.
  pi.on("session_shutdown", async () => {
    try {
      await client.close();
    } catch {
      /* ignore */
    }
  });
}
