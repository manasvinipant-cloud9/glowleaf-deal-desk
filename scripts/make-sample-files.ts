import { mkdirSync, writeFileSync } from "node:fs";
import { badFiles, buildXlsx, goodRows } from "../lib/samples";

mkdirSync("samples", { recursive: true });
const g = goodRows(14);
writeFileSync("samples/good_14_creators.xlsx", buildXlsx(g.creators, g.invites));
const small = goodRows(4);
writeFileSync("samples/good_4_creators.xlsx", buildXlsx(small.creators, small.invites));
for (const [code, { file }] of Object.entries(badFiles())) writeFileSync(`samples/bad_${code}.xlsx`, file);
writeFileSync("samples/bad_NOT_XLSX.txt", "plain text, not a workbook");
console.log("sample files written to ./samples");
