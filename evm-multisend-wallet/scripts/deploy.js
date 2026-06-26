"use strict";

const hre = require("hardhat");

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  console.log(`Deploying Disperse with account: ${deployer.address}`);

  const Disperse = await hre.ethers.getContractFactory("Disperse");
  const disperse = await Disperse.deploy();
  await disperse.waitForDeployment();

  const address = await disperse.getAddress();
  console.log(`Disperse deployed to: ${address}`);
  console.log("\nAdd this to your .env file:");
  console.log(`DISPERSE_ADDRESS=${address}`);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
