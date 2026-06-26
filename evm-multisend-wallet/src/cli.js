#!/usr/bin/env node
"use strict";

const { Command } = require("commander");
const pkg = require("../package.json");
const { sendNative, sendToken, disperseNative, disperseToken } = require("./sender");

const program = new Command();

program
  .name("multisend")
  .description("Batch-send native coin and ERC-20 tokens to many EVM addresses from a CSV file.")
  .version(pkg.version);

/** Options shared by every command. */
function withCommon(cmd) {
  return cmd
    .requiredOption("-f, --csv <path>", "path to the recipients CSV (address,amount)")
    .option("-r, --rpc <url>", "RPC endpoint (overrides RPC_URL)")
    .option("-k, --private-key <key>", "sender private key (overrides PRIVATE_KEY)")
    .option("-c, --chain-id <id>", "explicit chain id")
    .option("-d, --dry-run", "validate and preview without sending", false);
}

function run(fn) {
  return async (opts) => {
    try {
      await fn(opts);
    } catch (err) {
      console.error(`\nError: ${err.message}`);
      process.exitCode = 1;
    }
  };
}

withCommon(
  program.command("native").description("send native coin, one transaction per recipient"),
).action(run(sendNative));

withCommon(
  program
    .command("token")
    .description("send an ERC-20 token, one transfer per recipient")
    .requiredOption("-t, --token <address>", "ERC-20 token contract address"),
).action(run(sendToken));

withCommon(
  program
    .command("disperse-native")
    .description("send native coin to all recipients in a single tx (Disperse contract)")
    .option("--disperse <address>", "Disperse contract address (overrides DISPERSE_ADDRESS)"),
).action(run(disperseNative));

withCommon(
  program
    .command("disperse-token")
    .description("send an ERC-20 token to all recipients in a single tx (Disperse contract)")
    .requiredOption("-t, --token <address>", "ERC-20 token contract address")
    .option("--disperse <address>", "Disperse contract address (overrides DISPERSE_ADDRESS)"),
).action(run(disperseToken));

program.parseAsync(process.argv);
