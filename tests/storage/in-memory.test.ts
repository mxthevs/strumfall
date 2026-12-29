import { test } from "vitest";
import { keepInMemory } from "../../src/storage/in-memory";
import { checkContract } from "./contract";

test("keeps the contract in memory (AC-9)", () => checkContract(keepInMemory(), { lasts: false }));
