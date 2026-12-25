import { decodeOnly } from "/decode.mjs";
onmessage = async ({ data }) => postMessage(await decodeOnly(data.file, data.way));
