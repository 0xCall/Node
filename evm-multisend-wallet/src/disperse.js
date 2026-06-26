"use strict";

const { ethers } = require("ethers");

const DISPERSE_ABI = [
  "function disperseEther(address[] recipients, uint256[] values) payable",
  "function disperseToken(address token, address[] recipients, uint256[] values)",
  "function disperseTokenSimple(address token, address[] recipients, uint256[] values)",
];

/**
 * Build a contract instance for the Disperse contract.
 * @param {string} address deployed Disperse contract address
 * @param {ethers.Provider|ethers.Signer} runner provider or signer
 */
function getDisperse(address, runner) {
  return new ethers.Contract(address, DISPERSE_ABI, runner);
}

module.exports = { DISPERSE_ABI, getDisperse };
