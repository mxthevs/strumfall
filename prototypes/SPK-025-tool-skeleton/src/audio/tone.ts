import address from "./tone.worklet.ts?worker&url";
// Renders through a worklet without a click, which a normal output would need
export async function testTone(): Promise<boolean> {
  const context = new OfflineAudioContext(1, 256, 48000);
  await context.audioWorklet.addModule(address);
  new AudioWorkletNode(context, "tone").connect(context.destination);
  return (await context.startRendering()).getChannelData(0)[200] === 0.25;
}
