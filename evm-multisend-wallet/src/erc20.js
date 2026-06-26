"use strict";

const { ethers } = require("ethers");

const ERC20_ABI = [
  "function name() view returns (string)",
  "function symbol() view returns (string)",
  "function decimals() view returns (uint8)",
  "function balanceOf(address) view returns (uint256)",
  "function allowance(address owner, address spender) view returns (uint256)",
  "function approve(address spender, uint256 value) returns (bool)",
  "function transfer(address to, uint256 value) returns (bool)",
];

/**
 * Build a contract instance for an ERC-20 token.
 * @param {string} address token address
 * @param {ethers.Provider|ethers.Signer} runner provider or signer
 */
function getToken(address, runner) {
  return new ethers.Contract(address, ERC20_ABI, runner);
}

/**
 * Read basic metadata for an ERC-20 token.
 * @param {ethers.Contract} token
 * @returns {Promise<{ name: string, symbol: string, decimals: number }>}
 */
async function getTokenMeta(token) {
  const [name, symbol, decimals] = await Promise.all([
    token.name().catch(() => "Unknown"),
    token.symbol().catch(() => "???"),
    token.decimals(),
  ]);
  return { name, symbol, decimals: Number(decimals) };
}

module.exports = { ERC20_ABI, getToken, getTokenMeta };
