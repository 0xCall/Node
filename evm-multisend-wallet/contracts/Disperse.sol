// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @dev Minimal ERC-20 interface used by the Disperse contract.
interface IERC20 {
    function transfer(address to, uint256 value) external returns (bool);

    function transferFrom(address from, address to, uint256 value) external returns (bool);
}

/// @title Disperse
/// @notice Batch-send native coin or ERC-20 tokens to many recipients in a
///         single transaction to save gas. Inspired by disperse.app.
contract Disperse {
    /// @notice Send native coin to many recipients.
    /// @param recipients List of recipient addresses.
    /// @param values     Amount (in wei) to send to each recipient.
    /// @dev Any leftover balance (e.g. dust from over-sending) is refunded
    ///      to the caller.
    function disperseEther(address[] calldata recipients, uint256[] calldata values) external payable {
        require(recipients.length == values.length, "length mismatch");
        for (uint256 i = 0; i < recipients.length; i++) {
            (bool ok, ) = payable(recipients[i]).call{value: values[i]}("");
            require(ok, "ether transfer failed");
        }
        uint256 balance = address(this).balance;
        if (balance > 0) {
            (bool ok, ) = payable(msg.sender).call{value: balance}("");
            require(ok, "refund failed");
        }
    }

    /// @notice Send ERC-20 tokens to many recipients.
    /// @dev Pulls the full total from the caller once (requires prior approval
    ///      of `sum(values)`), then forwards to each recipient.
    function disperseToken(IERC20 token, address[] calldata recipients, uint256[] calldata values) external {
        require(recipients.length == values.length, "length mismatch");
        uint256 total = 0;
        for (uint256 i = 0; i < recipients.length; i++) {
            total += values[i];
        }
        require(token.transferFrom(msg.sender, address(this), total), "transferFrom failed");
        for (uint256 i = 0; i < recipients.length; i++) {
            require(token.transfer(recipients[i], values[i]), "transfer failed");
        }
    }

    /// @notice Send ERC-20 tokens directly from the caller to each recipient.
    /// @dev Cheaper for a small number of recipients because tokens are not
    ///      routed through this contract. Requires prior approval of
    ///      `sum(values)`.
    function disperseTokenSimple(
        IERC20 token,
        address[] calldata recipients,
        uint256[] calldata values
    ) external {
        require(recipients.length == values.length, "length mismatch");
        for (uint256 i = 0; i < recipients.length; i++) {
            require(token.transferFrom(msg.sender, recipients[i], values[i]), "transferFrom failed");
        }
    }
}
