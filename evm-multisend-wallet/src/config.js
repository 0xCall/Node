"use strict";

require("dotenv").config();

/**
 * Resolve and validate runtime configuration from CLI options and env vars.
 * CLI options take precedence over environment variables.
 *
 * @param {object} opts options parsed by commander
 * @param {object} [requirements] which fields are required
 * @returns {{ rpcUrl: string, privateKey: string|null, disperseAddress: string|null, chainId: number|null }}
 */
function resolveConfig(opts = {}, requirements = {}) {
  const rpcUrl = opts.rpc || process.env.RPC_URL;
  let privateKey = opts.privateKey || process.env.PRIVATE_KEY || null;
  const disperseAddress = opts.disperse || process.env.DISPERSE_ADDRESS || null;
  const chainId = opts.chainId
    ? Number(opts.chainId)
    : process.env.CHAIN_ID
      ? Number(process.env.CHAIN_ID)
      : null;

  if (!rpcUrl) {
    throw new Error("Missing RPC URL. Pass --rpc <url> or set RPC_URL in .env");
  }

  if (privateKey) {
    privateKey = privateKey.startsWith("0x") ? privateKey : `0x${privateKey}`;
  }

  if (requirements.privateKey && !privateKey) {
    throw new Error("Missing private key. Pass --private-key <key> or set PRIVATE_KEY in .env");
  }

  if (requirements.disperseAddress && !disperseAddress) {
    throw new Error(
      "Missing Disperse contract address. Pass --disperse <address> or set DISPERSE_ADDRESS in .env",
    );
  }

  return { rpcUrl, privateKey, disperseAddress, chainId };
}

module.exports = { resolveConfig };
