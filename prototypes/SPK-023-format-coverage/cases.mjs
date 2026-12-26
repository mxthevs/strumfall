// One synthetic chart per documented feature. Expected results are written by hand from the documentation, never from our output.
// notes: "tick type frets", where a fret may have a length ("1:96+3"), 0 is open, and 1 is green. Default track: lead expert.
// yarg: what is known about comparing with YARG. "decided" names a difference that an ADR chose; "tool" means that its tool cannot show it.
import { chart, midi, note, raw, signature, sng, sysex, tempo, track, words } from "./build.mjs";
const lead = (body, options) => ({ "notes.chart": chart({ ExpertSingle: body }, options) });
const guitar = (...events) => ({ "notes.mid": midi([track("PART GUITAR", ...events)]) });
const ini = (lines) => ({ "song.ini": `[song]\nname = Synthetic\nartist = Test Fixture\n${lines}\n` });
const G = 96, R = 97, Y = 98, B = 99, O = 100;
const scale = [note(0, G), note(480, R), note(640, Y), note(801, B), note(963, O)]; // Distances 480, 160, 161, 162
const chartScale = "0 = N 0 0\n192 = N 1 0\n256 = N 2 0\n321 = N 3 0\n387 = N 4 0"; // Distances 192, 64, 65, 66

export const cases = [
  // .chart
  ["chart", "five frets and open", lead("0 = N 0 0\n192 = N 1 0\n384 = N 2 0\n576 = N 3 0\n768 = N 4 0\n960 = N 7 0"), { notes: "0 strum 1; 192 strum 2; 384 strum 3; 576 strum 4; 768 strum 5; 960 strum 0" }],
  ["chart", "natural hammer-ons, 65 of 192 ticks", lead(chartScale), { notes: "0 strum 1; 192 strum 2; 256 hopo 3; 321 hopo 4; 387 strum 5" }],
  ["chart", "hammer-on distance at 480 ticks, 162", lead("0 = N 0 0\n162 = N 1 0\n325 = N 2 0", { song: "Resolution = 480" }), { notes: "0 strum 1; 162 hopo 2; 325 strum 3" }],
  ["chart", "same fret and chords are strummed", lead("0 = N 0 0\n48 = N 0 0\n96 = N 1 0\n96 = N 2 0\n144 = N 3 0"), { notes: "0 strum 1; 48 strum 1; 96 strum 2+3; 144 hopo 4" }],
  ["chart", "note after a chord that has it", lead("0 = N 0 0\n0 = N 1 0\n48 = N 1 0"), { notes: "0 strum 1+2; 48 hopo 2" }],
  ["chart", "force flips strum and hammer-on, chords too", lead("0 = N 0 0\n192 = N 1 0\n192 = N 5 0\n240 = N 2 0\n240 = N 5 0\n432 = N 2 0\n432 = N 3 0\n432 = N 5 0"), { notes: "0 strum 1; 192 hopo 2; 240 strum 3; 432 hopo 3+4" }],
  ["chart", "tap wins over force", lead("0 = N 0 0\n192 = N 1 0\n192 = N 6 0\n384 = N 2 0\n384 = N 5 0\n384 = N 6 0"), { notes: "0 strum 1; 192 tap 2; 384 tap 3" }],
  ["chart", "open hammer-on and open in a chord", lead("0 = N 0 0\n48 = N 7 0\n240 = N 7 0\n240 = N 2 0"), { notes: "0 strum 1; 48 hopo 0; 240 strum 0+3" }],
  ["chart", "short sustains stay, frets differ in length", lead("0 = N 0 10\n192 = N 1 96\n192 = N 2 48\n288 = N 3 0"), { notes: "0 strum 1:10; 192 strum 2:96+3:48; 288 strum 4" }],
  ["chart", "extended sustain", lead("0 = N 0 384\n192 = N 1 96"), { notes: "0 strum 1:384; 192 strum 2:96" }],
  ["chart", "star power, end excluded", lead("0 = S 2 192\n0 = N 0 0\n96 = N 1 0\n192 = N 2 0"), { notes: "0 strum 1; 96 strum 2; 192 strum 3", phrases: "star power 0-192" }],
  ["chart", "solo, end included", lead("0 = E solo\n0 = N 0 0\n192 = N 1 0\n192 = E soloend\n384 = N 2 0"), { notes: "0 strum 1; 192 strum 2; 384 strum 3", phrases: "solo 0-193" }],
  ["chart", "face-off and battle phrases", lead("0 = S 0 96\n0 = S 1 96\n0 = S 3 96\n0 = S 4 96\n0 = S 5 96\n0 = N 0 0"), { notes: "0 strum 1", report: [".chart: battle phrases", "face-off phrases"] }],
  ["chart", "all four instruments and difficulties", { "notes.chart": chart({ EasySingle: "0 = N 0 0", MediumDoubleBass: "0 = N 1 0", HardDoubleRhythm: "0 = N 2 0", ExpertDoubleGuitar: "0 = N 3 0" }) }, { tracks: { "lead easy": "0 strum 1", "bass medium": "0 strum 2", "rhythm hard": "0 strum 3", "coop expert": "0 strum 4" } }],
  ["chart", "other instruments are reported", { "notes.chart": chart({ ExpertSingle: "0 = N 0 0", ExpertDrums: "0 = N 0 0", ExpertKeyboard: "0 = N 0 0", ExpertGHLGuitar: "0 = N 0 0", ExpertSingleBass: "0 = N 0 0", ExpertVocals: "0 = N 0 0" }) }, { notes: "0 strum 1", report: ["instrument: Drums", "instrument: GHLGuitar", "instrument: Keyboard", "instrument: SingleBass", "instrument: Vocals"] }],
  ["chart", "tempo, time signature, and anchor", lead("0 = N 0 0", { sync: "0 = TS 4\n0 = B 120000\n768 = TS 7 4\n768 = A 2000000\n768 = B 60000\n1104 = TS 3 3\n1104 = B 150325" }), { notes: "0 strum 1", tempos: "0 120; 768 60; 1104 150.325", signs: "0 4/4; 768 7/16; 1104 3/8" }],
  ["chart", "missing tempo and time signature", lead("0 = N 0 0", { sync: "" }), { notes: "0 strum 1", tempos: "0 120", signs: "0 4/4" }],
  ["chart", "sections in both spellings, end, and lyrics", lead("0 = N 0 0", { events: '0 = E "section Start"\n192 = E "prc_Middle"\n384 = E "[section Third Part]"\n480 = E "lyric la"\n576 = E "end"' }), { notes: "0 strum 1", sections: "0 Start; 192 Middle; 384 Third Part", report: ["end marker", "lyrics"] }],
  ["chart", "hand positions and unknown events", lead("0 = N 0 0\n0 = E wail_on", { events: "0 = H 3 96\n0 = E \"something\"" }), { notes: "0 strum 1", report: [".chart: hand positions", "other global events", "other track events"] }],
  ["chart", "quotation marks and brackets inside text", lead("0 = N 0 0", { events: '0 = E "section The "Big" {Part}"' }), { notes: "0 strum 1", sections: '0 The "Big" {Part}' }],
  ["chart", "Offset in seconds", lead("0 = N 0 0", { song: "Resolution = 192\nOffset = 0.56" }), { notes: "0 strum 1", offset: 560 }],
  ["chart", "old HoPo value", lead("0 = N 0 0", { song: "Resolution = 192\nHoPo = 2.00" }), { notes: "0 strum 1", report: [".chart: HoPo value of an old tool"] }],
  ["chart", "byte order mark and Windows line ends", { "notes.chart": `\ufeff${chart({ ExpertSingle: "0 = N 0 0" })}`.replaceAll("\n", "\r\n") }, { notes: "0 strum 1" }],
  ["chart", "UTF-16", { "notes.chart": Uint8Array.from([0xff, 0xfe, ...[...chart({ ExpertSingle: "0 = N 0 0" })].flatMap((c) => [c.charCodeAt(0) & 255, c.charCodeAt(0) >> 8])]) }, { notes: "0 strum 1" }],
  ["chart", "several files, [Y] before [N]", { "Synthetic [N].chart": chart({ ExpertSingle: "0 = N 0 0" }), "Synthetic [Y].chart": chart({ ExpertSingle: "0 = N 1 0" }) }, { notes: "0 strum 2" }, "tool"],
  ["chart", "notes.chart before other names", { "Synthetic [Y].chart": chart({ ExpertSingle: "0 = N 0 0" }), "notes.chart": chart({ ExpertSingle: "0 = N 1 0" }) }, { notes: "0 strum 2" }],
  ["chart", "events out of order", lead("192 = N 1 0\n0 = N 0 0"), { notes: "0 strum 1; 192 strum 2" }],
  ["chart", "damaged: no resolution", lead("0 = N 0 0", { song: 'Name = "Synthetic"' }), { error: /ticks a beat/ }],
  ["chart", "damaged: no playable notes", { "notes.chart": chart({}) }, { error: /no guitar or bass/ }],

  // MIDI
  ["midi", "five frets", guitar(note(0, G), note(480, R), note(960, Y), note(1440, B), note(1920, O)), { notes: "0 strum 1; 480 strum 2; 960 strum 3; 1440 strum 4; 1920 strum 5" }],
  ["midi", "natural hammer-ons, a third of a beat plus one", guitar(...scale), { notes: "0 strum 1; 480 strum 2; 640 hopo 3; 801 hopo 4; 963 strum 5" }],
  ["midi", "note after a chord that has it", guitar(note(0, G), note(0, R), note(120, R), note(240, Y)), { notes: "0 strum 1+2; 120 strum 2; 240 hopo 3" }],
  ["midi", "force hammer-on and strum", guitar(note(0, G), note(480, R), note(480, 101, 10), note(600, Y), note(600, 102, 10), note(1080, G), note(1080, R), note(1080, 101, 10)), { notes: "0 strum 1; 480 hopo 2; 600 strum 3; 1080 hopo 1+2" }],
  ["midi", "tap by note 104, end excluded", guitar(note(0, 104, 480), note(0, G), note(240, R), note(480, Y)), { notes: "0 tap 1; 240 tap 2; 480 strum 3" }],
  ["midi", "tap by SysEx, end included", guitar(sysex(0, 3, 4, true), note(0, G), note(240, R), note(480, Y), sysex(480, 3, 4, false), note(960, B)), { notes: "0 tap 1; 240 tap 2; 480 tap 3; 960 strum 4" }],
  ["midi", "tap by SysEx for all difficulties", guitar(sysex(0, 255, 4, true), note(0, G), note(0, 84), sysex(240, 255, 4, false)), { tracks: { "lead expert": "0 tap 1", "lead hard": "0 tap 1" } }],
  ["midi", "open by SysEx, end excluded", guitar(sysex(0, 3, 1, true), note(0, G), sysex(480, 3, 1, false), note(480, G)), { notes: "0 strum 0; 480 strum 1" }],
  ["midi", "open by note 95 with ENHANCED_OPENS", guitar(words(0, "[ENHANCED_OPENS]"), note(0, 95), note(480, 95), note(480, Y)), { notes: "0 strum 0; 480 strum 0+3" }],
  ["midi", "note 95 without ENHANCED_OPENS", guitar(note(0, 95), note(0, G)), { notes: "0 strum 1", report: ["animation notes"] }],
  ["midi", "sustain cutoff at a third of a beat", guitar(note(0, G, 159), note(480, R, 160), note(960, Y, 480), note(960, B, 240)), { notes: "0 strum 1; 480 strum 2:160; 960 strum 3:480+4:240" }],
  ["midi", "star power 116 and solo 103", guitar(note(0, 116, 480), note(480, 103, 480), note(0, G), note(480, R), note(960, Y)), { notes: "0 strum 1; 480 strum 2; 960 strum 3", phrases: "star power 0-480; solo 480-960" }],
  ["midi", "103 without 116 is star power", guitar(note(0, 103, 480), note(0, G), note(480, R)), { notes: "0 strum 1; 480 strum 2", phrases: "star power 0-480" }, "decided"],
  ["midi", "star power for each difficulty", guitar(note(0, 103, 480), note(480, 91, 480), note(0, G), note(480, R), note(0, 84), note(480, 85)), { tracks: { "lead expert": "0 strum 1; 480 strum 2", "lead hard": "0 strum 1; 480 strum 2" }, phraseTracks: { "lead expert": "star power 0-480", "lead hard": "star power 480-960" } }, "decided"],
  ["midi", "116 wins over the marker of a difficulty", guitar(note(0, 116, 480), note(480, 91, 480), note(0, 84), note(480, 85)), { tracks: { "lead hard": "0 strum 1; 480 strum 2" }, phraseTracks: { "lead hard": "star power 0-480" } }],
  ["midi", "trill and tremolo lanes, Expert only", guitar(note(0, 127, 480), note(480, 126, 480), note(0, G), note(480, R), note(0, 84), note(480, 85)), { tracks: { "lead expert": "0 strum 1; 480 strum 2", "lead hard": "0 strum 1; 480 strum 2" }, phraseTracks: { "lead expert": "trill lane 0-480; tremolo lane 480-960", "lead hard": "" } }],
  ["midi", "lanes for Hard by velocity 41 to 50", guitar(note(0, 127, 480, 45), note(480, 126, 480, 40), note(0, 84), note(480, 85)), { tracks: { "lead hard": "0 strum 1; 480 strum 2" }, phraseTracks: { "lead hard": "trill lane 0-480" } }],
  ["midi", "big ending with coda", { "notes.mid": midi([track("PART GUITAR", ...[120, 121, 122, 123, 124].map((key) => note(480, key, 960)), note(0, G), note(480, R), note(1440, Y)), track("EVENTS", words(480, "[coda]"))]) }, { notes: "0 strum 1; 480 strum 2; 1440 strum 3", phrases: "big ending 480-1440" }],
  ["midi", "big ending without coda", guitar(...[120, 121, 122, 123, 124].map((key) => note(480, key, 960)), note(0, G)), { notes: "0 strum 1", report: ["MIDI: big ending without its event or some markers"] }],
  ["midi", "face-off phrases, general and per difficulty", guitar(note(0, 105, 480), note(0, 106, 480), note(0, 93, 480), note(0, 94, 480), note(0, G)), { notes: "0 strum 1", report: ["face-off phrases"] }],
  ["midi", "big note and animation notes", guitar(note(0, 110, 10), note(0, 45, 10), note(0, 108, 10), note(0, G)), { notes: "0 strum 1", report: ["MIDI: big note markers", "animation notes"] }],
  ["midi", "Guitar Hero 1 track", { "notes.mid": midi([track("T1 GEMS", note(0, G), note(480, R))]) }, { notes: "0 strum 1; 480 strum 2" }],
  ["midi", "co-op, bass, and rhythm tracks", { "notes.mid": midi([track("PART GUITAR COOP", note(0, G)), track("PART BASS", note(0, R)), track("PART RHYTHM", note(0, Y))]) }, { tracks: { "coop expert": "0 strum 1", "bass expert": "0 strum 2", "rhythm expert": "0 strum 3" } }],
  ["midi", "other instruments are reported", { "notes.mid": midi([track("PART GUITAR", note(0, G)), track("PART DRUMS", note(0, 96)), track("PART VOCALS", note(0, 60)), track("PART KEYS", note(0, 96)), track("PART REAL_GUITAR", note(0, 96))]) }, { notes: "0 strum 1", report: ["instrument: PART DRUMS", "instrument: PART KEYS", "instrument: PART REAL_GUITAR", "instrument: PART VOCALS"] }],
  ["midi", "notes almost together stay apart", guitar(note(0, G), note(0, R), note(5, Y)), { notes: "0 strum 1+2; 5 hopo 3", report: ["notes that nearly meet"] }],
  ["midi", "tempo and time signature", { "notes.mid": midi([track("PART GUITAR", note(0, G))], { sync: [...tempo(0, 120), ...signature(0, 4, 2), ...tempo(1920, 60), ...signature(1920, 7, 4)] }) }, { notes: "0 strum 1", tempos: "0 120; 1920 60", signs: "0 4/4; 1920 7/16" }],
  ["midi", "missing tempo and time signature", { "notes.mid": midi([track("PART GUITAR", note(0, G))], { sync: [] }) }, { notes: "0 strum 1", tempos: "0 120", signs: "0 4/4" }],
  ["midi", "sections, end, and coda", { "notes.mid": midi([track("PART GUITAR", note(0, G)), track("EVENTS", words(0, "[section Start]"), words(480, "[prc_middle]"), words(960, "[end]"))]) }, { notes: "0 strum 1", sections: "0 Start; 480 middle", report: ["end marker"] }],
  ["midi", "resolution other than 480", { "notes.mid": midi([track("PART GUITAR", note(0, G, 32), note(33, R, 31), note(67, Y))], { division: 96 }) }, { notes: "0 strum 1:32; 33 hopo 2; 67 strum 3" }],
  ["midi", "running status, also after a text event", { "notes.mid": midi([raw([0, 0xff, 3, 11, ...[..."PART GUITAR"].map((c) => c.charCodeAt(0)), 0, 0x90, 96, 100, 60, 96, 0, 0, 0xff, 1, 1, 65, 0x83, 0x24, 97, 100, 60, 97, 0, 0, 0xff, 0x2f, 0])]) }, { notes: "0 strum 1; 480 strum 2", report: ["other track events"] }],
  ["midi", "format 0, everything in one track", { "notes.mid": midi([track("PART GUITAR", tempo(0, 90), signature(0, 3, 2), note(0, G))], { format: 0 }) }, { notes: "0 strum 1", tempos: "0 90", signs: "0 3/4" }],
  ["midi", "note started again before it ends", guitar([[0, 1, 0x90, G, 100], [240, 1, 0x90, G, 100], [480, 0, 0x80, G, 0], [720, 0, 0x80, G, 0]]), { notes: "0 strum 1:480; 240 strum 1:480" }],
  ["midi", "damaged: time code resolution", { "notes.mid": midi([track("PART GUITAR", note(0, G))], { division: 0xe728 }) }, { error: /video frames/ }],
  ["midi", "damaged: cut off", { "notes.mid": midi([track("PART GUITAR", note(0, G), note(480, R))]).slice(0, -12) }, { error: /cut off/ }],
  ["midi", "damaged: not a MIDI file", { "notes.mid": "Synthetic text that is not MIDI" }, { error: /not a MIDI/ }],

  // song.ini
  ["ini", "delay in milliseconds, wins over Offset", { ...lead("0 = N 0 0", { song: "Resolution = 192\nOffset = 1" }), ...ini("delay = -250") }, { notes: "0 strum 1", offset: -250 }],
  ["ini", "hopo_frequency, .chart", { ...lead(chartScale), ...ini("hopo_frequency = 66") }, { notes: "0 strum 1; 192 strum 2; 256 hopo 3; 321 hopo 4; 387 hopo 5" }],
  ["ini", "hopo_frequency, MIDI", { ...guitar(...scale), ...ini("hopo_frequency = 170") }, { notes: "0 strum 1; 480 strum 2; 640 hopo 3; 801 hopo 4; 963 hopo 5" }],
  ["ini", "eighthnote_hopo, MIDI", { ...guitar(note(0, G), note(240, R), note(482, Y)), ...ini("eighthnote_hopo = 1") }, { notes: "0 strum 1; 240 hopo 2; 482 strum 3" }],
  ["ini", "eighthnote_hopo, .chart", { ...lead("0 = N 0 0\n96 = N 1 0\n194 = N 2 0"), ...ini("eighthnote_hopo = True") }, { notes: "0 strum 1; 96 hopo 2; 194 strum 3" }],
  ["ini", "eighthnote_hopo, .chart, one tick too far", { ...lead("0 = N 0 0\n97 = N 1 0"), ...ini("eighthnote_hopo = True") }, { notes: "0 strum 1; 97 strum 2" }],
  ...[[0, 80], [1, 120], [2, 160], [3, 240], [4, 320], [5, 480]].map(([value, ticks]) => ["ini", `hopofreq ${value}, 1/${{ 0: 24, 1: 16, 2: 12, 3: 8, 4: 6, 5: 4 }[value]} step`, { ...guitar(note(0, G), note(ticks, R), note(2 * ticks + 2, Y)), ...ini(`hopofreq = ${value}`) }, { notes: `0 strum 1; ${ticks} hopo 2; ${2 * ticks + 2} strum 3` }]),
  ["ini", "sustain_cutoff_threshold, MIDI", { ...guitar(note(0, G, 40), note(480, R, 39)), ...ini("sustain_cutoff_threshold = 40") }, { notes: "0 strum 1:40; 480 strum 2" }],
  ["ini", "sustain_cutoff_threshold, .chart", { ...lead("0 = N 0 40\n192 = N 1 39"), ...ini("sustain_cutoff_threshold = 40") }, { notes: "0 strum 1:40; 192 strum 2" }],
  ["ini", "multiplier_note 103 beside 116", { ...guitar(note(0, 103, 480), note(480, 116, 480), note(0, G), note(480, R)), ...ini("multiplier_note = 103") }, { notes: "0 strum 1; 480 strum 2", phrases: "star power 0-480" }],
  ["ini", "star_power_note 116 without 116", { ...guitar(note(0, 103, 480), note(0, G)), ...ini("star_power_note = 116") }, { notes: "0 strum 1", phrases: "solo 0-480" }],
  ["ini", "comments, spaces, case, and old encoding", { ...lead(chartScale), "song.ini": Uint8Array.from([..."; made by a tool\r\n[Song]\r\nname=Synth".split("").map((c) => c.charCodeAt(0)), 0xe9, ..."tique\r\n  Hopo_Frequency   =   66 ; note\r\n".split("").map((c) => c.charCodeAt(0))]) }, { notes: "0 strum 1; 192 strum 2; 256 hopo 3; 321 hopo 4; 387 hopo 5" }, "tool"],
  ["ini", "end_events is reported", { ...lead("0 = N 0 0"), ...ini("end_events = 0") }, { notes: "0 strum 1", report: ["song.ini: end_events"] }],

  // .sng
  ["sng", "chart and settings inside", { "synthetic.sng": sng({ name: "Synthetic", hopo_frequency: "66" }, { "notes.chart": bytes(chart({ ExpertSingle: chartScale })), "song.ogg": Uint8Array.from({ length: 300 }, (_, i) => i & 255) }) }, { notes: "0 strum 1; 192 strum 2; 256 hopo 3; 321 hopo 4; 387 hopo 5" }],
  ["sng", "MIDI, and files in subfolders", { "synthetic.sng": sng({ name: "Synthetic" }, { "images/album.png": Uint8Array.from([1, 2, 3]), "notes.mid": midi([track("PART GUITAR", note(0, G))]) }) }, { notes: "0 strum 1" }],
  ["sng", "no settings at all", { "synthetic.sng": sng({}, { "notes.chart": bytes(chart({ ExpertSingle: "0 = N 0 0" })) }) }, { notes: "0 strum 1" }],
  ["sng", "damaged: cut off", { "synthetic.sng": sng({ name: "Synthetic" }, { "notes.chart": bytes(chart({ ExpertSingle: "0 = N 0 0" })) }).slice(0, -20) }, { error: /damaged/ }],
  ["sng", "newer version", { "synthetic.sng": sng({}, { "notes.chart": bytes(chart({ ExpertSingle: "0 = N 0 0" })) }, { version: 2 }) }, { error: /newer version/ }],
  ["sng", "not an .sng file", { "synthetic.sng": "Synthetic" }, { error: /not an \.sng/ }],
].map(([format, feature, files, expected, yarg]) => ({ format, feature, expected, yarg, files: new Map(Object.entries(files).map(([name, content]) => [name, bytes(content)])) }));
function bytes(content) { return typeof content === "string" ? new TextEncoder().encode(content) : content; }
