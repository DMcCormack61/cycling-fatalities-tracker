import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { prepareImports } from "./load-crash-imports.mjs";
import { googleMapsSearchUrl } from "../src/lib/google-maps-url.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

test("bundled FARS and PennDOT files are far larger than the curated seed", () => {
  const fars = JSON.parse(readFileSync(join(root, "data/crash-imports/fars.json"), "utf8"));
  const penndot = JSON.parse(readFileSync(join(root, "data/crash-imports/penndot.json"), "utf8"));
  const news = JSON.parse(readFileSync(join(root, "data/crash-imports/news.json"), "utf8"));
  assert.ok(fars.length > 3000);
  assert.equal(fars.filter((row) => row.occurredOn.startsWith("2024")).length, 1103);
  assert.ok(fars.every((row) => row.victimName == null && row.verified === true && row.ingestSource === "fars"));
  assert.equal(fars.filter((row) => /^\d/.test(row.city) || row.city === "District of Columbia County").length, 0);
  assert.ok(penndot.length > 4000);
  assert.ok(penndot.filter((row) => row.context.includes("Lancaster traffic region")).length > 800);
  assert.ok(penndot.every((row) => row.victimName == null && row.stateCode === "PA"));
  assert.ok(news.length > 0);
  assert.ok(news.every((row) => row.ingestSource === "news"));
  assert.ok(news.some((row) => row.reviewStatus === "pending" && row.verified === false));
  assert.ok(news.some((row) => row.reviewStatus === "published" && row.verified === true));
  assert.ok(
    news.every(
      (row) =>
        (row.reviewStatus === "pending" && row.verified === false) ||
        (row.reviewStatus === "published" && row.verified === true) ||
        (row.reviewStatus === "rejected" && row.verified === false),
    ),
  );
  const prepared = prepareImports(root);
  assert.ok(prepared.fars.length > 3000);
  assert.ok(prepared.penndot.length > 4000);
  assert.ok(prepared.suppressed.farsCurated >= 1);
  assert.ok(prepared.suppressed.penndotFars >= 1);
});

test("Nov 1 2026 desk sweep publishes confirmed crashes and queues the undated one", () => {
  const news = JSON.parse(readFileSync(join(root, "data/crash-imports/news.json"), "utf8"));
  const kirkpatrick = news.find((row) => row.id === "news-cf4b8958fe213d2e");
  assert.equal(kirkpatrick.victimName, "Shannon Kirkpatrick");
  assert.equal(kirkpatrick.reviewStatus, "published");
  assert.equal(kirkpatrick.verified, true);
  assert.equal(kirkpatrick.occurredOn, "2026-10-30");

  const mays = news.find((row) => row.id === "news-b8212b4f13a77c95");
  assert.equal(mays.victimName, 'William "Frank" Mays');
  assert.equal(mays.reviewStatus, "published");
  assert.equal(mays.verified, true);
  assert.equal(mays.fatalities, 1);
  assert.equal(mays.occurredOn, "2026-10-18");

  const phoenix = news.find((row) => row.id === "news-b32b49bfb7d77f23");
  assert.equal(phoenix.reviewStatus, "published");
  assert.equal(phoenix.verified, true);
  assert.equal(phoenix.injured, 2);
  assert.equal(phoenix.victimName, null);
  assert.equal(phoenix.occurredOn, "2026-10-30");

  const harris = news.find((row) => row.id === "news-c05fccba3dfff9a7");
  assert.equal(harris.victimName, "Corey Harris");
  assert.equal(harris.reviewStatus, "pending");
  assert.equal(harris.verified, false);
  assert.equal(harris.datePrecision, "published");
  assert.match(harris.context, /exact crash date is not stated/i);

  const ids = new Set(news.map((row) => row.id));
  assert.equal(ids.size, news.length);
  const prepared = prepareImports(root);
  for (const id of [kirkpatrick.id, mays.id, phoenix.id, harris.id]) {
    assert.ok(prepared.news.some((row) => row.id === id));
  }
});

test("Nov 2 2026 desk sweep publishes confirmed crashes and queues the rest", () => {
  const news = JSON.parse(readFileSync(join(root, "data/crash-imports/news.json"), "utf8"));
  const byId = new Map(news.map((row) => [row.id, row]));

  const donahue = byId.get("news-5abd54cf29b6d382");
  assert.equal(donahue.victimName, "Kenneth Donahue");
  assert.equal(donahue.reviewStatus, "published");
  assert.equal(donahue.verified, true);
  assert.equal(donahue.fatalities, 1);
  assert.equal(donahue.injured, 1);
  assert.equal(donahue.occurredOn, "2026-11-01");

  const butcher = byId.get("news-1247d458cf90c006");
  assert.equal(butcher.victimName, "Dean Edward Butcher");
  assert.equal(butcher.reviewStatus, "published");
  assert.equal(butcher.outcome, "killed");
  assert.equal(butcher.occurredOn, "2026-10-31");

  const wesley = byId.get("news-3204cc3f0b9c77d4");
  assert.equal(wesley.reviewStatus, "published");
  assert.equal(wesley.victimName, null);
  assert.equal(wesley.fatalities, 1);
  assert.equal(wesley.city, "Wesley Chapel");

  const colby = byId.get("news-dcb8f0b939be7d6e");
  assert.equal(colby.victimName, "Matthew Colby");
  assert.equal(colby.reviewStatus, "published");
  assert.equal(colby.injured, 1);
  assert.match(colby.summary, /Acura/);

  const honolulu = byId.get("news-eb48f5d669dd5656");
  assert.equal(honolulu.reviewStatus, "published");
  assert.equal(honolulu.helmet, "no");
  assert.equal(honolulu.severity, "critical");
  assert.equal(honolulu.occurredOn, "2026-10-30");

  const thomas = byId.get("news-5d99338b2f55b9f8");
  assert.equal(thomas.victimName, 'Sterling Wolfgang "Wolf" Thomas');
  assert.equal(thomas.reviewStatus, "published");
  assert.equal(thomas.vehicleType, "motorcycle");
  assert.equal(thomas.occurredOn, "2026-07-02");
  assert.equal(thomas.fatalities, 1);

  const dedham = byId.get("news-ce83070a9ed00ca9");
  assert.equal(dedham.reviewStatus, "pending");
  assert.equal(dedham.verified, false);
  assert.match(dedham.context, /injury is not stated/i);

  const train = byId.get("news-c0d9b5679633d2a0");
  assert.equal(train.reviewStatus, "pending");
  assert.match(train.context, /no motor vehicle/i);

  const mesa = byId.get("news-1264004e4ba33bf1");
  assert.equal(mesa.reviewStatus, "pending");
  assert.match(mesa.context, /not confirmed the three were riding bicycles/i);

  const rahman = byId.get("news-35c1bda03d710964");
  assert.match(rahman.summary, /Aaron K\. Tart Jr\./);
  assert.match(rahman.summary, /windshield/);
  assert.equal(rahman.reviewStatus, "published");

  const mays = byId.get("news-b8212b4f13a77c95");
  assert.match(mays.summary, /wheel well/);
  assert.equal(mays.reviewStatus, "published");

  const austin = byId.get("news-3f324f1f132214f8");
  assert.equal(austin.victimName, null);

  const ids = new Set(news.map((row) => row.id));
  assert.equal(ids.size, news.length);
  const prepared = prepareImports(root);
  for (const id of [donahue.id, butcher.id, wesley.id, colby.id, honolulu.id, thomas.id, dedham.id, train.id, mesa.id]) {
    assert.ok(prepared.news.some((row) => row.id === id), id);
  }
});

test("Nov 3 2026 desk sweep publishes confirmed crashes and skips the rest", () => {
  const news = JSON.parse(readFileSync(join(root, "data/crash-imports/news.json"), "utf8"));
  const byId = new Map(news.map((row) => [row.id, row]));

  const sacramento = byId.get("news-9386fb2d7730367f");
  assert.equal(sacramento.reviewStatus, "published");
  assert.equal(sacramento.verified, true);
  assert.equal(sacramento.outcome, "killed");
  assert.equal(sacramento.fatalities, 1);
  assert.equal(sacramento.victimName, null);
  assert.equal(sacramento.occurredOn, "2026-11-02");
  assert.equal(sacramento.vehicleType, "pickup");
  assert.equal(sacramento.roadwayType, "Stockton Boulevard");
  assert.equal(sacramento.city, "Sacramento");
  assert.match(sacramento.summary, /Victory Avenue/);

  const charleston = byId.get("news-f86a54867ec1e096");
  assert.equal(charleston.reviewStatus, "published");
  assert.equal(charleston.verified, true);
  assert.equal(charleston.fatalities, 1);
  assert.equal(charleston.victimName, "Christopher D. Skeens");
  assert.equal(charleston.occurredOn, "2026-11-02");
  assert.equal(charleston.city, "South Charleston");
  assert.equal(charleston.stateCode, "WV");
  assert.match(charleston.summary, /4100 block of MacCorkle Avenue/);
  assert.match(charleston.context, /400 block/);

  const hubbard = byId.get("news-751af9ac5112d31b");
  assert.equal(hubbard.victimName, "Andre J. Hubbard");
  assert.equal(hubbard.reviewStatus, "published");
  assert.equal(hubbard.verified, true);
  assert.equal(hubbard.outcome, "serious_injury");
  assert.equal(hubbard.injured, 1);
  assert.equal(hubbard.fatalities, 0);
  assert.equal(hubbard.occurredOn, "2026-11-01");
  assert.equal(hubbard.helmet, "no");
  assert.equal(hubbard.vehicleType, "SUV");
  assert.match(hubbard.summary, /Volkswagen Atlas/);

  const rahman = byId.get("news-35c1bda03d710964");
  assert.equal(rahman.reviewStatus, "published");
  assert.equal(rahman.victimName, "Maksudur Rahman");
  assert.equal(
    news.filter((row) => row.city === "Voorhees" && row.roadwayType === "Route 73").length,
    1,
  );
  assert.equal(
    news.some((row) => /wilson way/i.test(`${row.summary} ${row.locationName}`)),
    false,
  );

  const ids = new Set(news.map((row) => row.id));
  assert.equal(ids.size, news.length);
  const prepared = prepareImports(root);
  for (const id of [sacramento.id, charleston.id, hubbard.id, rahman.id]) {
    assert.ok(prepared.news.some((row) => row.id === id), id);
  }
});

test("Nov 5 2026 desk sweep publishes the day's confirmed crashes", () => {
  const news = JSON.parse(readFileSync(join(root, "data/crash-imports/news.json"), "utf8"));
  const byId = new Map(news.map((row) => [row.id, row]));

  const grandPrairie = byId.get("news-cf9b6ba38c284b14");
  assert.equal(grandPrairie.reviewStatus, "published");
  assert.equal(grandPrairie.verified, true);
  assert.equal(grandPrairie.outcome, "killed");
  assert.equal(grandPrairie.fatalities, 1);
  assert.equal(grandPrairie.victimName, null);
  assert.equal(grandPrairie.occurredOn, "2026-11-03");
  assert.equal(grandPrairie.city, "Grand Prairie");
  assert.equal(grandPrairie.stateCode, "TX");
  assert.equal(grandPrairie.driverStatus, "at_scene");
  assert.match(grandPrairie.summary, /Bill Irwin Street/);
  assert.equal(grandPrairie.latitude, 32.74921);

  const eriksen = byId.get("news-75ffef76ffa73801");
  assert.equal(eriksen.victimName, "Frances Max Eriksen");
  assert.equal(eriksen.reviewStatus, "published");
  assert.equal(eriksen.verified, true);
  assert.equal(eriksen.outcome, "killed");
  assert.equal(eriksen.occurredOn, "2026-11-03");
  assert.equal(eriksen.city, "Maricopa");
  assert.equal(eriksen.driverStatus, "unknown");
  assert.match(eriksen.context, /hit-and-run/);

  const gag = byId.get("news-a281fd8236da1def");
  assert.equal(gag.victimName, "Louisa Gag");
  assert.equal(gag.reviewStatus, "published");
  assert.equal(gag.verified, true);
  assert.equal(gag.fatalities, 1);
  assert.equal(gag.occurredOn, "2026-07-09");
  assert.equal(gag.city, "Boston");
  assert.equal(gag.vehicleType, "truck");
  assert.match(gag.summary, /Parker Street/);

  const withrow = byId.get("news-659f8c3a194b65a2");
  assert.equal(withrow.victimName, 'Catherine "Cate" Withrow');
  assert.equal(withrow.reviewStatus, "published");
  assert.equal(withrow.verified, true);
  assert.equal(withrow.occurredOn, "2026-07-06");
  assert.equal(withrow.city, "Fort Collins");
  assert.equal(withrow.vehicleType, "truck");
  assert.match(withrow.summary, /Baldivia/);

  const redmond = byId.get("news-a38b60511646dff8");
  assert.equal(redmond.reviewStatus, "published");
  assert.equal(redmond.outcome, "serious_injury");
  assert.equal(redmond.severity, "high");
  assert.equal(redmond.crashType, "hit-and-run");
  assert.equal(redmond.driverStatus, "fled");
  assert.equal(redmond.city, "Redmond");
  assert.equal(redmond.occurredOn, "2026-11-04");

  const flint = byId.get("news-3b12442cc0ff2179");
  assert.equal(flint.reviewStatus, "published");
  assert.equal(flint.severity, "critical");
  assert.equal(flint.vehicleType, "SUV");
  assert.equal(flint.driverStatus, "at_scene");
  assert.equal(flint.city, "Flint");
  assert.match(flint.summary, /Jeep Grand Cherokee/);

  const scottsdale = byId.get("news-6e18f5aa62844956");
  assert.equal(scottsdale.reviewStatus, "published");
  assert.equal(scottsdale.city, "Scottsdale");
  assert.equal(scottsdale.severity, "critical");
  assert.equal(scottsdale.crashType, "intersection");
  assert.match(scottsdale.summary, /Lone Mountain/);

  const tempe = byId.get("news-29989c6379fa87a4");
  assert.equal(tempe.reviewStatus, "published");
  assert.equal(tempe.city, "Tempe");
  assert.equal(tempe.severity, "critical");
  assert.equal(tempe.outcome, "killed");
  assert.equal(tempe.fatalities, 1);
  assert.equal(tempe.injured, 0);
  assert.equal(tempe.driverStatus, "at_scene");
  assert.match(tempe.summary, /McKellips/);

  const damariscotta = byId.get("news-0e1a7189e18a7694");
  assert.equal(damariscotta.reviewStatus, "published");
  assert.equal(damariscotta.city, "Damariscotta");
  assert.equal(damariscotta.crashType, "hit-and-run");
  assert.equal(damariscotta.driverStatus, "fled");
  assert.equal(damariscotta.severity, "high");
  assert.equal(damariscotta.victimAgeBand, "60\u201369");

  const martinville = byId.get("news-119b9830653954a1");
  assert.equal(martinville.reviewStatus, "published");
  assert.equal(martinville.city, "St. Martinville");
  assert.equal(martinville.severity, "critical");
  assert.equal(martinville.vehicleType, "truck");
  assert.match(martinville.summary, /Port Street/);

  const beekmantown = byId.get("news-4f345677a867d766");
  assert.equal(beekmantown.reviewStatus, "published");
  assert.equal(beekmantown.city, "Beekmantown");
  assert.equal(beekmantown.severity, "moderate");
  assert.equal(beekmantown.latitude, null);
  assert.equal(beekmantown.longitude, null);
  assert.match(beekmantown.context, /no pin/i);
  assert.match(beekmantown.summary, /Spellman Road/);

  const added = [
    grandPrairie,
    eriksen,
    gag,
    withrow,
    redmond,
    flint,
    scottsdale,
    tempe,
    damariscotta,
    martinville,
    beekmantown,
  ];
  assert.equal(added.filter((row) => row.outcome === "killed").length, 5);
  assert.equal(added.filter((row) => row.outcome === "serious_injury").length, 6);
  assert.ok(added.every((row) => row.verified === true && row.reviewStatus === "published"));
  assert.ok(added.every((row) => row.ingestSource === "news" && row.datePrecision === "day"));

  const ids = new Set(news.map((row) => row.id));
  assert.equal(ids.size, news.length);
  const prepared = prepareImports(root);
  for (const row of added) {
    assert.ok(
      prepared.news.some((item) => item.id === row.id),
      row.id,
    );
  }
});

test("Nov 6 2026 desk sweep publishes confirmed crashes and records the Tempe death", () => {
  const news = JSON.parse(readFileSync(join(root, "data/crash-imports/news.json"), "utf8"));
  const byId = new Map(news.map((row) => [row.id, row]));

  const columbus = byId.get("news-d325ff8dd5acd45b");
  assert.equal(columbus.reviewStatus, "published");
  assert.equal(columbus.verified, true);
  assert.equal(columbus.outcome, "killed");
  assert.equal(columbus.fatalities, 1);
  assert.equal(columbus.injured, 0);
  assert.equal(columbus.victimName, "Dion Watts");
  assert.equal(columbus.occurredOn, "2026-11-05");
  assert.equal(columbus.city, "Columbus");
  assert.equal(columbus.stateCode, "OH");
  assert.equal(columbus.crashType, "intersection");
  assert.equal(columbus.driverStatus, "at_scene");
  assert.equal(columbus.lighting, "dark");
  assert.match(columbus.summary, /Kenny Road/);
  assert.match(columbus.summary, /7:37/);
  assert.equal(columbus.latitude, 40.00665);

  const elkGrove = byId.get("news-6ee8392311b134eb");
  assert.equal(elkGrove.reviewStatus, "published");
  assert.equal(elkGrove.verified, true);
  assert.equal(elkGrove.outcome, "serious_injury");
  assert.equal(elkGrove.severity, "critical");
  assert.equal(elkGrove.victimAgeBand, "70\u201379");
  assert.equal(elkGrove.victimName, null);
  assert.equal(elkGrove.helmet, "no");
  assert.equal(elkGrove.driverStatus, "at_scene");
  assert.equal(elkGrove.city, "Elk Grove");
  assert.equal(elkGrove.occurredOn, "2026-11-05");
  assert.match(elkGrove.summary, /Matina Drive/);
  assert.equal(elkGrove.latitude, 38.38205);

  const batavia = byId.get("news-0338287e98d92ce6");
  assert.equal(batavia.reviewStatus, "published");
  assert.equal(batavia.verified, true);
  assert.equal(batavia.outcome, "serious_injury");
  assert.equal(batavia.severity, "high");
  assert.equal(batavia.crashType, "hit-and-run");
  assert.equal(batavia.driverStatus, "fled");
  assert.equal(batavia.vehicleType, "car");
  assert.equal(batavia.victimName, null);
  assert.equal(batavia.city, "Batavia");
  assert.equal(batavia.stateCode, "NY");
  assert.equal(batavia.occurredOn, "2026-11-05");
  assert.equal(batavia.latitude, null);
  assert.equal(batavia.longitude, null);
  assert.match(batavia.summary, /North Spruce Street/);
  assert.match(batavia.summary, /Altima/);
  assert.match(batavia.context, /no pin/i);
  assert.equal(byId.get("news-622b83864458e7b9"), undefined);

  const albertLea = byId.get("news-f9b8b135d5c43c40");
  assert.equal(albertLea.reviewStatus, "published");
  assert.equal(albertLea.verified, true);
  assert.equal(albertLea.outcome, "serious_injury");
  assert.equal(albertLea.severity, "low");
  assert.equal(albertLea.victimAgeBand, "10\u201319");
  assert.equal(albertLea.victimName, null);
  assert.equal(albertLea.city, "Albert Lea");
  assert.equal(albertLea.occurredOn, "2026-11-04");
  assert.match(albertLea.summary, /Madison Avenue/);
  assert.equal(albertLea.latitude, 43.64343);

  const battleCreek = byId.get("news-cecadb8c2c548739");
  assert.equal(battleCreek.reviewStatus, "published");
  assert.equal(battleCreek.verified, true);
  assert.equal(battleCreek.outcome, "killed");
  assert.equal(battleCreek.fatalities, 1);
  assert.equal(battleCreek.injured, 0);
  assert.equal(battleCreek.victimName, "David Webster");
  assert.equal(battleCreek.victimAgeBand, "80\u201389");
  assert.equal(battleCreek.driverStatus, "at_scene");
  assert.equal(battleCreek.city, "Battle Creek");
  assert.equal(battleCreek.stateCode, "MI");
  assert.equal(battleCreek.occurredOn, "2026-11-03");
  assert.match(battleCreek.summary, /Cherrywood Lane/);
  assert.equal(battleCreek.latitude, 42.28955);

  const hyannis = byId.get("news-29a0f5274e17b2eb");
  assert.equal(hyannis.reviewStatus, "published");
  assert.equal(hyannis.verified, true);
  assert.equal(hyannis.outcome, "serious_injury");
  assert.equal(hyannis.severity, "high");
  assert.equal(hyannis.crashType, "intersection");
  assert.equal(hyannis.vehicleType, "car");
  assert.equal(hyannis.city, "Hyannis");
  assert.equal(hyannis.stateCode, "MA");
  assert.equal(hyannis.occurredOn, "2026-11-02");
  assert.match(hyannis.summary, /Rosary Road/);
  assert.equal(hyannis.latitude, 41.67099);

  const laredo = byId.get("news-107355a29a91fdf0");
  assert.equal(laredo.reviewStatus, "published");
  assert.equal(laredo.verified, true);
  assert.equal(laredo.outcome, "serious_injury");
  assert.equal(laredo.severity, "high");
  assert.equal(laredo.crashType, "hit-and-run");
  assert.equal(laredo.driverStatus, "charged");
  assert.equal(laredo.victimName, null);
  assert.equal(laredo.victimAgeBand, "20\u201329");
  assert.equal(laredo.city, "Laredo");
  assert.equal(laredo.stateCode, "TX");
  assert.equal(laredo.occurredOn, "2026-11-01");
  assert.match(laredo.summary, /Mauro Sandoval/);
  assert.match(laredo.summary, /Zapata/);
  assert.equal(laredo.latitude, 27.49582);

  const wilson = byId.get("news-260856213f6225ac");
  assert.equal(wilson.victimName, "Autumn D. Wilson");
  assert.equal(wilson.reviewStatus, "published");
  assert.equal(wilson.verified, true);
  assert.equal(wilson.outcome, "serious_injury");
  assert.equal(wilson.severity, "moderate");
  assert.equal(wilson.victimAgeBand, "20\u201329");
  assert.equal(wilson.vehicleType, "pickup");
  assert.equal(wilson.city, "Sugarcreek Borough");
  assert.equal(wilson.stateCode, "PA");
  assert.equal(wilson.occurredOn, "2026-10-30");
  assert.match(wilson.summary, /Gibb Road/);
  assert.equal(wilson.latitude, 41.40479);

  const tempe = byId.get("news-29989c6379fa87a4");
  assert.equal(tempe.outcome, "killed");
  assert.equal(tempe.fatalities, 1);
  assert.equal(tempe.injured, 0);
  assert.equal(tempe.severity, "critical");
  assert.equal(tempe.city, "Tempe");
  assert.equal(tempe.latitude, 33.45123);
  assert.equal(tempe.longitude, -111.92656);
  assert.match(tempe.title, /killed/);
  assert.match(tempe.summary, /later died/);
  assert.match(tempe.summary, /McKellips/);

  const added = [columbus, elkGrove, batavia, albertLea, battleCreek, hyannis, laredo, wilson];
  assert.equal(added.filter((row) => row.outcome === "killed").length, 2);
  assert.equal(added.filter((row) => row.outcome === "serious_injury").length, 6);
  assert.ok(added.every((row) => row.verified === true && row.reviewStatus === "published"));
  assert.ok(added.every((row) => row.ingestSource === "news" && row.datePrecision === "day"));

  const ids = new Set(news.map((row) => row.id));
  assert.equal(ids.size, news.length);
  const prepared = prepareImports(root);
  for (const row of [...added, tempe]) {
    assert.ok(
      prepared.news.some((item) => item.id === row.id),
      row.id,
    );
  }
});

test("Nov 7 2026 desk sweep names two riders and publishes the day's confirmed crashes", () => {
  const news = JSON.parse(readFileSync(join(root, "data/crash-imports/news.json"), "utf8"));
  const byId = new Map(news.map((row) => [row.id, row]));

  const columbus = byId.get("news-d325ff8dd5acd45b");
  assert.equal(columbus.victimName, "Dion Watts");
  assert.equal(columbus.victimAgeBand, "20\u201329");
  assert.equal(columbus.vehicleType, "SUV");
  assert.equal(columbus.reviewStatus, "published");
  assert.equal(columbus.verified, true);
  assert.equal(columbus.outcome, "killed");
  assert.equal(columbus.occurredOn, "2026-11-05");
  assert.equal(columbus.latitude, 40.00665);
  assert.equal(columbus.longitude, -83.03423);
  assert.match(columbus.summary, /Porsche Cayenne/);
  assert.match(columbus.summary, /Preston Avenue/);
  assert.match(columbus.context, /Lane Avenue/);

  const battleCreek = byId.get("news-cecadb8c2c548739");
  assert.equal(battleCreek.victimName, "David Webster");
  assert.equal(battleCreek.victimAgeBand, "80\u201389");
  assert.equal(battleCreek.reviewStatus, "published");
  assert.equal(battleCreek.verified, true);
  assert.equal(battleCreek.outcome, "killed");
  assert.equal(battleCreek.occurredOn, "2026-11-03");
  assert.equal(battleCreek.latitude, 42.28955);
  assert.match(battleCreek.summary, /Woodland Church/);
  assert.match(battleCreek.summary, /Cherrywood Lane/);

  const vicksburg = byId.get("news-97facf22283c4d4c");
  assert.equal(vicksburg.reviewStatus, "published");
  assert.equal(vicksburg.verified, true);
  assert.equal(vicksburg.outcome, "serious_injury");
  assert.equal(vicksburg.severity, "moderate");
  assert.equal(vicksburg.crashType, "hit-and-run");
  assert.equal(vicksburg.driverStatus, "charged");
  assert.equal(vicksburg.vehicleType, "pickup");
  assert.equal(vicksburg.victimName, null);
  assert.equal(vicksburg.city, "Vicksburg");
  assert.equal(vicksburg.stateCode, "MS");
  assert.equal(vicksburg.occurredOn, "2026-11-06");
  assert.match(vicksburg.summary, /Nissan Titan/);
  assert.match(vicksburg.summary, /leg pain/);
  assert.equal(vicksburg.latitude, 32.3237);

  const honolulu = byId.get("news-bd920cc9ff932acc");
  assert.equal(honolulu.reviewStatus, "published");
  assert.equal(honolulu.verified, true);
  assert.equal(honolulu.outcome, "serious_injury");
  assert.equal(honolulu.severity, "critical");
  assert.equal(honolulu.vehicleType, "bus");
  assert.equal(honolulu.helmet, "no");
  assert.equal(honolulu.victimName, null);
  assert.equal(honolulu.victimAgeBand, "10\u201319");
  assert.equal(honolulu.driverStatus, "at_scene");
  assert.equal(honolulu.city, "Honolulu");
  assert.equal(honolulu.stateCode, "HI");
  assert.equal(honolulu.occurredOn, "2026-11-06");
  assert.match(honolulu.summary, /Laumaka Street/);
  assert.equal(honolulu.latitude, 21.33088);

  const chicago = byId.get("news-9e7e606a74a96a0a");
  assert.equal(chicago.reviewStatus, "pending");
  assert.equal(chicago.verified, false);
  assert.equal(chicago.outcome, "killed");
  assert.equal(chicago.fatalities, 1);
  assert.equal(chicago.victimName, null);
  assert.equal(chicago.victimAgeBand, "60\u201369");
  assert.equal(chicago.vehicleType, "SUV");
  assert.equal(chicago.city, "Chicago");
  assert.equal(chicago.occurredOn, "2026-11-06");
  assert.match(chicago.context, /not confirmed as a bicycle/i);
  assert.match(chicago.summary, /stand-up electric scooter/);
  assert.equal(chicago.latitude, 41.99037);
  assert.equal(
    news.some((row) => /armour square/i.test(row.summary) && row.reviewStatus === "published"),
    false,
  );

  const sanDiego = byId.get("news-a5e70d1181e2e4b4");
  assert.equal(sanDiego.reviewStatus, "published");
  assert.equal(sanDiego.verified, true);
  assert.equal(sanDiego.outcome, "serious_injury");
  assert.equal(sanDiego.severity, "high");
  assert.equal(sanDiego.vehicleType, "truck");
  assert.equal(sanDiego.victimName, null);
  assert.equal(sanDiego.victimAgeBand, "50\u201359");
  assert.equal(sanDiego.city, "San Diego");
  assert.equal(sanDiego.stateCode, "CA");
  assert.equal(sanDiego.occurredOn, "2026-11-05");
  assert.match(sanDiego.summary, /Ford F-650/);
  assert.match(sanDiego.summary, /6000 Miramar Road/);
  assert.equal(sanDiego.latitude, 32.87727);

  const elkton = byId.get("news-dae4bd53a1be9af5");
  assert.equal(elkton.reviewStatus, "published");
  assert.equal(elkton.verified, true);
  assert.equal(elkton.outcome, "serious_injury");
  assert.equal(elkton.severity, "high");
  assert.equal(elkton.crashType, "intersection");
  assert.equal(elkton.victimName, null);
  assert.equal(elkton.city, "Elkton");
  assert.equal(elkton.stateCode, "MD");
  assert.equal(elkton.occurredOn, "2026-11-05");
  assert.match(elkton.summary, /Howard Street/);
  assert.equal(elkton.latitude, 39.60567);

  const middlebury = byId.get("news-97a08d3c19e3d787");
  assert.equal(middlebury.reviewStatus, "published");
  assert.equal(middlebury.verified, true);
  assert.equal(middlebury.outcome, "serious_injury");
  assert.equal(middlebury.severity, "low");
  assert.equal(middlebury.crashType, "hit-and-run");
  assert.equal(middlebury.driverStatus, "fled");
  assert.equal(middlebury.vehicleType, "SUV");
  assert.equal(middlebury.victimName, null);
  assert.equal(middlebury.city, "Middlebury");
  assert.equal(middlebury.stateCode, "VT");
  assert.equal(middlebury.occurredOn, "2026-10-26");
  assert.match(middlebury.summary, /Subaru Crosstrek/);
  assert.match(middlebury.summary, /minor injuries/);
  assert.equal(middlebury.latitude, 44.01302);

  const published = [vicksburg, honolulu, sanDiego, elkton, middlebury];
  assert.equal(published.filter((row) => row.outcome === "serious_injury").length, 5);
  assert.ok(published.every((row) => row.verified === true && row.reviewStatus === "published"));
  assert.ok(published.every((row) => row.ingestSource === "news" && row.datePrecision === "day"));
  assert.equal(chicago.reviewStatus, "pending");

  const ids = new Set(news.map((row) => row.id));
  assert.equal(ids.size, news.length);
  const prepared = prepareImports(root);
  for (const row of [...published, chicago, columbus, battleCreek]) {
    assert.ok(
      prepared.news.some((item) => item.id === row.id),
      row.id,
    );
  }
});

test("Nov 8 2026 desk sweep publishes confirmed crashes and queues the Tuttle Avenue incident", () => {
  const news = JSON.parse(readFileSync(join(root, "data/crash-imports/news.json"), "utf8"));
  const penndot = JSON.parse(readFileSync(join(root, "data/crash-imports/penndot.json"), "utf8"));
  const byId = new Map(news.map((row) => [row.id, row]));

  const holly = byId.get("news-ad409e4ff3428367");
  assert.equal(holly.reviewStatus, "published");
  assert.equal(holly.verified, true);
  assert.equal(holly.outcome, "killed");
  assert.equal(holly.severity, "critical");
  assert.equal(holly.fatalities, 1);
  assert.equal(holly.injured, 20);
  assert.equal(holly.victimName, "Patrick Allen Turner");
  assert.equal(holly.victimAgeBand, "60\u201369");
  assert.equal(holly.crashType, "hit-and-run");
  assert.equal(holly.driverStatus, "charged");
  assert.equal(holly.vehicleType, "car");
  assert.equal(holly.city, "Holly Springs");
  assert.equal(holly.stateCode, "NC");
  assert.equal(holly.occurredOn, "2026-11-07");
  assert.equal(holly.lighting, "daylight");
  assert.match(holly.summary, /Optimist Farm Road/);
  assert.match(holly.summary, /Talicud Trail/);
  assert.match(holly.summary, /Donald Robert Morris-Jones/);
  assert.match(holly.summary, /Capital Cycling Club/);
  assert.equal(holly.latitude, 35.66183);
  assert.equal(holly.longitude, -78.77253);
  assert.ok(news[5].occurredOn >= holly.occurredOn);

  const gibsonton = byId.get("news-29e3e38ab745a5a8");
  assert.equal(gibsonton.reviewStatus, "published");
  assert.equal(gibsonton.verified, true);
  assert.equal(gibsonton.outcome, "killed");
  assert.equal(gibsonton.fatalities, 1);
  assert.equal(gibsonton.injured, 0);
  assert.equal(gibsonton.victimName, null);
  assert.equal(gibsonton.crashType, "hit-from-behind");
  assert.equal(gibsonton.driverStatus, "charged");
  assert.equal(gibsonton.vehicleType, "car");
  assert.equal(gibsonton.city, "Gibsonton");
  assert.equal(gibsonton.stateCode, "FL");
  assert.equal(gibsonton.occurredOn, "2026-11-07");
  assert.equal(gibsonton.lighting, "dark");
  assert.match(gibsonton.summary, /Michael Barr/);
  assert.match(gibsonton.summary, /0\.162/);
  assert.match(gibsonton.summary, /west shoulder/);
  assert.equal(gibsonton.latitude, 27.86741);
  assert.equal(gibsonton.longitude, -82.38643);

  const fruitville = byId.get("news-ebdeef28d2685297");
  assert.equal(fruitville.reviewStatus, "published");
  assert.equal(fruitville.verified, true);
  assert.equal(fruitville.outcome, "serious_injury");
  assert.equal(fruitville.severity, "high");
  assert.equal(fruitville.victimName, null);
  assert.equal(fruitville.vehicleType, "pickup");
  assert.equal(fruitville.crashType, "intersection");
  assert.equal(fruitville.city, "Sarasota");
  assert.equal(fruitville.stateCode, "FL");
  assert.equal(fruitville.occurredOn, "2026-11-07");
  assert.equal(fruitville.lighting, "daylight");
  assert.match(fruitville.summary, /Brink Avenue/);
  assert.match(fruitville.summary, /condition/);
  assert.equal(fruitville.latitude, 27.33745);
  assert.equal(fruitville.longitude, -82.50992);

  const newberry = byId.get("news-8bc626f73b893a77");
  assert.equal(newberry.reviewStatus, "published");
  assert.equal(newberry.verified, true);
  assert.equal(newberry.outcome, "serious_injury");
  assert.equal(newberry.severity, "low");
  assert.equal(newberry.victimName, null);
  assert.equal(newberry.driverStatus, "charged");
  assert.equal(newberry.crashType, "intersection");
  assert.equal(newberry.city, "Newberry");
  assert.equal(newberry.stateCode, "FL");
  assert.equal(newberry.occurredOn, "2026-11-05");
  assert.match(newberry.summary, /Oak View Middle School/);
  assert.match(newberry.summary, /minor scrapes/);
  assert.equal(newberry.latitude, 29.63911);
  assert.equal(newberry.longitude, -82.60659);

  const tuttle = byId.get("news-28f3cfbae6175db2");
  assert.equal(tuttle.reviewStatus, "pending");
  assert.equal(tuttle.verified, false);
  assert.equal(tuttle.outcome, "serious_injury");
  assert.equal(tuttle.city, "Sarasota");
  assert.equal(tuttle.occurredOn, "2026-11-05");
  assert.equal(tuttle.vehicleType, null);
  assert.match(tuttle.context, /No motor vehicle was confirmed/);
  assert.match(tuttle.summary, /Girls Inc/);
  assert.equal(tuttle.latitude, 27.33647);
  assert.equal(tuttle.longitude, -82.51404);

  const somersetOfficial = penndot.find((row) => row.id === "penndot-2025090261");
  assert.equal(somersetOfficial.fatalities, 1);
  assert.equal(somersetOfficial.occurredOn, "2025-09-01");
  assert.equal(somersetOfficial.datePrecision, "month");
  assert.equal(somersetOfficial.city, "Somerset County");
  assert.equal(
    news.some((row) => row.victimName === "Aaron Lancaster" || /10770 Somerset Pike/.test(row.summary)),
    false,
  );

  const published = [holly, gibsonton, fruitville, newberry];
  assert.equal(published.filter((row) => row.outcome === "killed").length, 2);
  assert.equal(published.filter((row) => row.outcome === "serious_injury").length, 2);
  assert.ok(published.every((row) => row.verified === true && row.reviewStatus === "published"));
  assert.ok(published.every((row) => row.ingestSource === "news" && row.datePrecision === "day"));
  assert.equal(tuttle.reviewStatus, "pending");

  const ids = new Set(news.map((row) => row.id));
  assert.equal(ids.size, news.length);
  const prepared = prepareImports(root);
  for (const row of [...published, tuttle]) {
    assert.ok(
      prepared.news.some((item) => item.id === row.id),
      row.id,
    );
  }
});

test("Nov 10 2026 desk sweep publishes confirmed crashes and queues the Chicago pedicab", () => {
  const news = JSON.parse(readFileSync(join(root, "data/crash-imports/news.json"), "utf8"));
  const byId = new Map(news.map((row) => [row.id, row]));

  const katy = byId.get("news-617218ca3f9e390e");
  assert.equal(katy.reviewStatus, "published");
  assert.equal(katy.verified, true);
  assert.equal(katy.outcome, "killed");
  assert.equal(katy.severity, "critical");
  assert.equal(katy.fatalities, 1);
  assert.equal(katy.injured, 0);
  assert.equal(katy.victimName, "Chinwe Keisha Egbo");
  assert.equal(katy.victimAgeBand, "20\u201329");
  assert.equal(katy.crashType, "hit-and-run");
  assert.equal(katy.driverStatus, "charged");
  assert.equal(katy.vehicleType, "SUV");
  assert.equal(katy.city, "Katy");
  assert.equal(katy.stateCode, "TX");
  assert.equal(katy.occurredOn, "2026-11-08");
  assert.equal(katy.lighting, "dark");
  assert.match(katy.summary, /Pitts Road/);
  assert.match(katy.summary, /Trianna Denise Walker/);
  assert.match(katy.summary, /failure to stop and render aid/);
  assert.match(katy.context, /KHOU reported the same Pitts Road crash/);
  assert.equal(katy.latitude, 29.83111);
  assert.equal(katy.longitude, -95.84019);
  assert.equal(katy.sourceName, "FOX 26 Houston");
  assert.ok(news[5].occurredOn >= katy.occurredOn);

  const gulf = byId.get("news-71ea297ef82a1825");
  assert.equal(gulf.reviewStatus, "published");
  assert.equal(gulf.verified, true);
  assert.equal(gulf.outcome, "killed");
  assert.equal(gulf.fatalities, 1);
  assert.equal(gulf.injured, 0);
  assert.equal(gulf.victimName, null);
  assert.equal(gulf.crashType, "intersection");
  assert.equal(gulf.driverStatus, "at_scene");
  assert.equal(gulf.vehicleType, "car");
  assert.equal(gulf.city, "Gulf Breeze");
  assert.equal(gulf.stateCode, "FL");
  assert.equal(gulf.occurredOn, "2026-11-08");
  assert.equal(gulf.lighting, "dark");
  assert.match(gulf.summary, /Portside Drive/);
  assert.match(gulf.summary, /19-year-old/);
  assert.equal(gulf.latitude, 30.3904);
  assert.equal(gulf.longitude, -87.06243);

  const greensboro = byId.get("news-ed7ee6886cee2b8e");
  assert.equal(greensboro.reviewStatus, "published");
  assert.equal(greensboro.verified, true);
  assert.equal(greensboro.outcome, "killed");
  assert.equal(greensboro.fatalities, 1);
  assert.equal(greensboro.victimName, "Napoleon Ellerbe");
  assert.equal(greensboro.victimAgeBand, "30\u201339");
  assert.equal(greensboro.crashType, "other");
  assert.equal(greensboro.driverStatus, "at_scene");
  assert.equal(greensboro.vehicleType, "SUV");
  assert.equal(greensboro.city, "Greensboro");
  assert.equal(greensboro.stateCode, "NC");
  assert.equal(greensboro.occurredOn, "2026-11-07");
  assert.match(greensboro.summary, /Reedy Fork Parkway/);
  assert.match(greensboro.summary, /Cadillac SRX/);
  assert.match(greensboro.context, /FOX8 WGHP/);
  assert.equal(greensboro.latitude, 36.17567);
  assert.equal(greensboro.longitude, -79.71214);

  const missaukee = byId.get("news-a411145719115faf");
  assert.equal(missaukee.reviewStatus, "published");
  assert.equal(missaukee.verified, true);
  assert.equal(missaukee.outcome, "killed");
  assert.equal(missaukee.fatalities, 1);
  assert.equal(missaukee.victimName, null);
  assert.equal(missaukee.victimAgeBand, "30\u201339");
  assert.equal(missaukee.crashType, "hit-from-behind");
  assert.equal(missaukee.vehicleType, null);
  assert.equal(missaukee.city, "Clam Union Township");
  assert.equal(missaukee.stateCode, "MI");
  assert.equal(missaukee.occurredOn, "2026-11-07");
  assert.equal(missaukee.lighting, "dark");
  assert.match(missaukee.summary, /Prosper Road/);
  assert.match(missaukee.summary, /eastbound/);
  assert.match(missaukee.context, /A motor vehicle was involved/);
  assert.equal(missaukee.latitude, 44.24302);
  assert.equal(missaukee.longitude, -85.0435);

  const chicago = byId.get("news-8c3425353a202637");
  assert.equal(chicago.reviewStatus, "pending");
  assert.equal(chicago.verified, false);
  assert.equal(chicago.outcome, "serious_injury");
  assert.equal(chicago.city, "Chicago");
  assert.equal(chicago.stateCode, "IL");
  assert.equal(chicago.occurredOn, "2026-11-08");
  assert.equal(chicago.vehicleType, "car");
  assert.match(chicago.context, /Not confirmed as a bicycle/);
  assert.match(chicago.summary, /pedicab/);
  assert.equal(chicago.latitude, 41.87322);
  assert.equal(chicago.longitude, -87.6206);

  const published = [katy, gulf, greensboro, missaukee];
  assert.equal(published.filter((row) => row.outcome === "killed").length, 4);
  assert.equal(published.filter((row) => row.outcome === "serious_injury").length, 0);
  assert.ok(published.every((row) => row.verified === true && row.reviewStatus === "published"));
  assert.ok(published.every((row) => row.ingestSource === "news" && row.datePrecision === "day"));
  assert.equal(chicago.reviewStatus, "pending");
  assert.equal(
    news.filter((row) => row.victimName === "Chinwe Keisha Egbo" || /4100 block of Pitts Road/.test(row.summary))
      .length,
    1,
  );

  const ids = new Set(news.map((row) => row.id));
  assert.equal(ids.size, news.length);
  const prepared = prepareImports(root);
  for (const row of [...published, chicago]) {
    assert.ok(
      prepared.news.some((item) => item.id === row.id),
      row.id,
    );
  }
});

test("Nov 11 2026 desk sweep publishes confirmed crashes and queues the Armour dispatch", () => {
  const news = JSON.parse(readFileSync(join(root, "data/crash-imports/news.json"), "utf8"));
  const byId = new Map(news.map((row) => [row.id, row]));

  const phenix = byId.get("news-834703803975d7d3");
  assert.equal(phenix.reviewStatus, "published");
  assert.equal(phenix.verified, true);
  assert.equal(phenix.outcome, "killed");
  assert.equal(phenix.severity, "critical");
  assert.equal(phenix.fatalities, 1);
  assert.equal(phenix.injured, 0);
  assert.equal(phenix.victimName, null);
  assert.equal(phenix.victimAgeBand, "30\u201339");
  assert.equal(phenix.crashType, "intersection");
  assert.equal(phenix.driverStatus, "unknown");
  assert.equal(phenix.vehicleType, null);
  assert.equal(phenix.city, "Phenix City");
  assert.equal(phenix.stateCode, "AL");
  assert.equal(phenix.occurredOn, "2026-11-10");
  assert.equal(phenix.lighting, "dark");
  assert.match(phenix.summary, /Sandfort Road/);
  assert.match(phenix.summary, /10:10/);
  assert.match(phenix.summary, /Arthur Sumbry Jr/);
  assert.match(phenix.context, /16th Avenue North/);
  assert.equal(phenix.latitude, 32.45625);
  assert.equal(phenix.longitude, -85.01512);
  assert.equal(
    news.filter((row) => row.victimName === "Bartlo Pascual-Bartlome").length,
    0,
  );

  const leesburg = byId.get("news-f048de12728a81c1");
  assert.equal(leesburg.reviewStatus, "published");
  assert.equal(leesburg.verified, true);
  assert.equal(leesburg.outcome, "killed");
  assert.equal(leesburg.fatalities, 1);
  assert.equal(leesburg.injured, 0);
  assert.equal(leesburg.victimName, null);
  assert.equal(leesburg.victimAgeBand, "30\u201339");
  assert.equal(leesburg.crashType, "intersection");
  assert.equal(leesburg.driverStatus, "charged");
  assert.equal(leesburg.vehicleType, "pickup");
  assert.equal(leesburg.city, "Leesburg");
  assert.equal(leesburg.stateCode, "VA");
  assert.equal(leesburg.occurredOn, "2026-11-10");
  assert.equal(leesburg.lighting, "dark");
  assert.match(leesburg.summary, /Clayton P\. Templeton/);
  assert.match(leesburg.summary, /Prosperity Avenue/);
  assert.equal(leesburg.latitude, 39.10639);
  assert.equal(leesburg.longitude, -77.54789);

  const kansasCity = byId.get("news-537e205d87430371");
  assert.equal(kansasCity.reviewStatus, "published");
  assert.equal(kansasCity.verified, true);
  assert.equal(kansasCity.outcome, "serious_injury");
  assert.equal(kansasCity.severity, "critical");
  assert.equal(kansasCity.helmet, "no");
  assert.equal(kansasCity.vehicleType, "SUV");
  assert.equal(kansasCity.driverStatus, "at_scene");
  assert.equal(kansasCity.victimName, null);
  assert.equal(kansasCity.city, "Kansas City");
  assert.equal(kansasCity.stateCode, "MO");
  assert.equal(kansasCity.occurredOn, "2026-11-10");
  assert.equal(kansasCity.lighting, "daylight");
  assert.match(kansasCity.summary, /Kia Sorento/);
  assert.match(kansasCity.summary, /87th Street/);
  assert.match(kansasCity.context, /place point/);
  assert.equal(kansasCity.latitude, 39.10011);
  assert.equal(kansasCity.longitude, -94.57814);

  const armour = byId.get("news-65a0e23b12925d0a");
  assert.equal(armour.reviewStatus, "pending");
  assert.equal(armour.verified, false);
  assert.equal(armour.outcome, "serious_injury");
  assert.equal(armour.city, "Kansas City");
  assert.equal(armour.stateCode, "MO");
  assert.equal(armour.occurredOn, "2026-11-10");
  assert.equal(armour.vehicleType, "car");
  assert.match(
    armour.context,
    /No police statement or news article has confirmed that the person was riding a bicycle/,
  );
  assert.match(armour.summary, /Gillham Road/);
  assert.equal(armour.latitude, 39.06362);
  assert.equal(armour.longitude, -94.581);

  const greenville = byId.get("news-9eedd744576a73d3");
  assert.equal(greenville.reviewStatus, "published");
  assert.equal(greenville.verified, true);
  assert.equal(greenville.outcome, "serious_injury");
  assert.equal(greenville.severity, "high");
  assert.equal(greenville.victimName, null);
  assert.equal(greenville.victimAgeBand, "10\u201319");
  assert.equal(greenville.vehicleType, "truck");
  assert.equal(greenville.city, "Greenville");
  assert.equal(greenville.stateCode, "NC");
  assert.equal(greenville.occurredOn, "2026-11-09");
  assert.equal(greenville.lighting, "daylight");
  assert.match(greenville.summary, /J\.H\. Rose High School/);
  assert.match(greenville.summary, /Arlington Boulevard/);
  assert.match(greenville.context, /already filed/);
  assert.equal(greenville.latitude, 35.59365);
  assert.equal(greenville.longitude, -77.38611);

  const clarksville = byId.get("news-5be474f57d250136");
  assert.equal(clarksville.reviewStatus, "published");
  assert.equal(clarksville.verified, true);
  assert.equal(clarksville.outcome, "serious_injury");
  assert.equal(clarksville.severity, "high");
  assert.equal(clarksville.victimName, null);
  assert.equal(clarksville.victimAgeBand, "60\u201369");
  assert.equal(clarksville.vehicleType, "car");
  assert.equal(clarksville.city, "Clarksville");
  assert.equal(clarksville.stateCode, "TN");
  assert.equal(clarksville.occurredOn, "2026-10-09");
  assert.equal(clarksville.lighting, "dark");
  assert.match(clarksville.summary, /2760 Trenton Road/);
  assert.match(clarksville.context, /early Wednesday/);
  assert.equal(clarksville.latitude, 36.58934);
  assert.equal(clarksville.longitude, -87.31333);

  const katy = byId.get("news-617218ca3f9e390e");
  assert.equal(katy.victimName, "Chinwe Keisha Egbo");
  assert.equal(
    news.filter((row) => row.victimName === "Chinwe Keisha Egbo" || /4100 block of Pitts Road/.test(row.summary))
      .length,
    1,
  );

  const published = [phenix, leesburg, kansasCity, greenville, clarksville];
  assert.equal(published.filter((row) => row.outcome === "killed").length, 2);
  assert.equal(published.filter((row) => row.outcome === "serious_injury").length, 3);
  assert.ok(published.every((row) => row.verified === true && row.reviewStatus === "published"));
  assert.ok(published.every((row) => row.ingestSource === "news" && row.datePrecision === "day"));
  assert.equal(armour.reviewStatus, "pending");

  const ids = new Set(news.map((row) => row.id));
  assert.equal(ids.size, news.length);
  const prepared = prepareImports(root);
  for (const row of [...published, armour]) {
    assert.ok(
      prepared.news.some((item) => item.id === row.id),
      row.id,
    );
  }
});

test("Nov 12 2026 desk sweep publishes confirmed crashes and queues the rest", () => {
  const news = JSON.parse(readFileSync(join(root, "data/crash-imports/news.json"), "utf8"));
  const byId = new Map(news.map((row) => [row.id, row]));

  const taylorsville = byId.get("news-a82be10c1098a0e0");
  assert.equal(taylorsville.reviewStatus, "published");
  assert.equal(taylorsville.verified, true);
  assert.equal(taylorsville.outcome, "serious_injury");
  assert.equal(taylorsville.severity, "critical");
  assert.equal(taylorsville.fatalities, 0);
  assert.equal(taylorsville.injured, 1);
  assert.equal(taylorsville.victimName, null);
  assert.equal(taylorsville.victimAgeBand, "10\u201319");
  assert.equal(taylorsville.crashType, "intersection");
  assert.equal(taylorsville.driverStatus, "at_scene");
  assert.equal(taylorsville.vehicleType, "SUV");
  assert.equal(taylorsville.city, "Taylorsville");
  assert.equal(taylorsville.stateCode, "UT");
  assert.equal(taylorsville.occurredOn, "2026-11-11");
  assert.equal(taylorsville.lighting, "daylight");
  assert.match(taylorsville.summary, /4200 South/);
  assert.match(taylorsville.summary, /Primary Children's Hospital/);
  assert.match(taylorsville.context, /West Valley City/);
  assert.equal(taylorsville.latitude, 40.67973);
  assert.equal(taylorsville.longitude, -111.93825);
  assert.ok(news[5].occurredOn >= taylorsville.occurredOn);

  const orion = byId.get("news-28ffd3360b1a22a3");
  assert.equal(orion.reviewStatus, "pending");
  assert.equal(orion.verified, false);
  assert.equal(orion.outcome, "serious_injury");
  assert.equal(orion.severity, "critical");
  assert.equal(orion.city, "Orion Township");
  assert.equal(orion.stateCode, "MI");
  assert.equal(orion.occurredOn, "2026-11-11");
  assert.equal(orion.vehicleType, null);
  assert.match(orion.context, /No motor vehicle was involved/);
  assert.match(orion.summary, /sewer pipe/);
  assert.match(orion.summary, /Axford Street/);
  assert.equal(orion.latitude, 42.78951);
  assert.equal(orion.longitude, -83.24582);

  const pittsfield = byId.get("news-fbad610c64661f59");
  assert.equal(pittsfield.reviewStatus, "published");
  assert.equal(pittsfield.verified, true);
  assert.equal(pittsfield.outcome, "killed");
  assert.equal(pittsfield.severity, "critical");
  assert.equal(pittsfield.fatalities, 1);
  assert.equal(pittsfield.injured, 0);
  assert.equal(pittsfield.victimName, "Jeffrey Cookson");
  assert.equal(pittsfield.victimAgeBand, "50\u201359");
  assert.equal(pittsfield.crashType, "hit-and-run");
  assert.equal(pittsfield.driverStatus, "fled");
  assert.equal(pittsfield.vehicleType, "car");
  assert.equal(pittsfield.city, "Pittsfield");
  assert.equal(pittsfield.stateCode, "ME");
  assert.equal(pittsfield.occurredOn, "2026-11-10");
  assert.equal(pittsfield.lighting, "dusk");
  assert.match(pittsfield.summary, /Peltoma Avenue/);
  assert.match(pittsfield.summary, /4:30/);
  assert.match(pittsfield.summary, /Jetta/);
  assert.match(pittsfield.context, /496 Peltoma Avenue/);
  assert.equal(pittsfield.latitude, 44.77238);
  assert.equal(pittsfield.longitude, -69.36434);
  assert.equal(pittsfield.sourceName, "WMTW");

  const marlboro = byId.get("news-0d9de49fbde0faf2");
  assert.equal(marlboro.reviewStatus, "pending");
  assert.equal(marlboro.verified, false);
  assert.equal(marlboro.outcome, "serious_injury");
  assert.equal(marlboro.city, "Marlboro Township");
  assert.equal(marlboro.stateCode, "OH");
  assert.equal(marlboro.occurredOn, "2026-11-10");
  assert.equal(marlboro.vehicleType, "SUV");
  assert.equal(marlboro.helmet, "worn");
  assert.match(marlboro.context, /Not confirmed as a bicycle/);
  assert.match(marlboro.summary, /Smith Kramer Street/);
  assert.equal(marlboro.latitude, 40.93891);
  assert.equal(marlboro.longitude, -81.29146);

  const bolton = byId.get("news-5771f1a16a0467e4");
  assert.equal(bolton.reviewStatus, "pending");
  assert.equal(bolton.verified, false);
  assert.equal(bolton.outcome, "serious_injury");
  assert.equal(bolton.city, "Bolton");
  assert.equal(bolton.stateCode, "MS");
  assert.equal(bolton.occurredOn, "2026-11-07");
  assert.equal(bolton.vehicleType, null);
  assert.equal(bolton.latitude, null);
  assert.equal(bolton.longitude, null);
  assert.match(bolton.context, /injury is not stated/i);
  assert.match(bolton.summary, /Champion Hill Road/);

  const plano = byId.get("news-8db0ee7e95ed31fa");
  assert.equal(plano.reviewStatus, "published");
  assert.equal(plano.verified, true);
  assert.equal(plano.outcome, "serious_injury");
  assert.equal(plano.severity, "high");
  assert.equal(plano.crashType, "hit-and-run");
  assert.equal(plano.driverStatus, "fled");
  assert.equal(plano.victimName, null);
  assert.equal(plano.city, "Plano");
  assert.equal(plano.stateCode, "TX");
  assert.equal(plano.occurredOn, "2026-10-06");
  assert.equal(plano.lighting, "dark");
  assert.match(plano.summary, /East Park Boulevard/);
  assert.match(plano.summary, /N Avenue/);
  assert.match(plano.summary, /Oct\. 6/);
  assert.equal(plano.latitude, 33.03132);
  assert.equal(plano.longitude, -96.69492);

  const elkGrove = byId.get("news-6ee8392311b134eb");
  assert.equal(elkGrove.outcome, "serious_injury");
  assert.equal(elkGrove.fatalities, 0);
  assert.equal(elkGrove.injured, 1);
  assert.equal(elkGrove.reviewStatus, "published");
  assert.equal(elkGrove.city, "Elk Grove");
  assert.equal(elkGrove.occurredOn, "2026-11-05");

  const published = [taylorsville, pittsfield, plano];
  assert.equal(published.filter((row) => row.outcome === "killed").length, 1);
  assert.equal(published.filter((row) => row.outcome === "serious_injury").length, 2);
  assert.ok(published.every((row) => row.verified === true && row.reviewStatus === "published"));
  assert.ok(published.every((row) => row.ingestSource === "news" && row.datePrecision === "day"));
  assert.equal(orion.reviewStatus, "pending");
  assert.equal(marlboro.reviewStatus, "pending");
  assert.equal(bolton.reviewStatus, "pending");
  assert.equal(
    news.filter((row) => row.victimName === "Jeffrey Cookson" || /Peltoma Avenue/.test(row.summary)).length,
    1,
  );
  assert.equal(
    news.filter((row) => row.city === "Bolton" && row.occurredOn === "2026-11-07").length,
    1,
  );

  const ids = new Set(news.map((row) => row.id));
  assert.equal(ids.size, news.length);
  const prepared = prepareImports(root);
  for (const row of [...published, orion, marlboro, bolton]) {
    assert.ok(
      prepared.news.some((item) => item.id === row.id),
      row.id,
    );
  }
});

test("Nov 13 2026 desk sweep publishes confirmed crashes and queues the rest", () => {
  const news = JSON.parse(readFileSync(join(root, "data/crash-imports/news.json"), "utf8"));
  const byId = new Map(news.map((row) => [row.id, row]));

  const miami = byId.get("news-4d007bdf5b89b7ef");
  assert.equal(miami.reviewStatus, "published");
  assert.equal(miami.verified, true);
  assert.equal(miami.outcome, "killed");
  assert.equal(miami.severity, "critical");
  assert.equal(miami.fatalities, 1);
  assert.equal(miami.injured, 0);
  assert.equal(miami.victimName, null);
  assert.equal(miami.crashType, "intersection");
  assert.equal(miami.driverStatus, "at_scene");
  assert.equal(miami.vehicleType, "car");
  assert.equal(miami.city, "Miami Gardens");
  assert.equal(miami.stateCode, "FL");
  assert.equal(miami.occurredOn, "2026-11-12");
  assert.equal(miami.lighting, "dark");
  assert.match(miami.summary, /215th Street/);
  assert.match(miami.summary, /San Simeon Way/);
  assert.match(miami.summary, /5:46/);
  assert.match(miami.context, /Miami Gardens/);
  assert.equal(miami.latitude, 25.97315);
  assert.equal(miami.longitude, -80.19445);

  const dallas = byId.get("news-7ecd962c7303e87f");
  assert.equal(dallas.reviewStatus, "published");
  assert.equal(dallas.verified, true);
  assert.equal(dallas.outcome, "killed");
  assert.equal(dallas.fatalities, 1);
  assert.equal(dallas.injured, 0);
  assert.equal(dallas.victimName, null);
  assert.equal(dallas.crashType, "intersection");
  assert.equal(dallas.driverStatus, "at_scene");
  assert.equal(dallas.vehicleType, "pickup");
  assert.equal(dallas.city, "Dallas");
  assert.equal(dallas.stateCode, "TX");
  assert.equal(dallas.occurredOn, "2026-11-11");
  assert.equal(dallas.lighting, "dark");
  assert.match(dallas.summary, /Marsalis/);
  assert.match(dallas.summary, /9:12/);
  assert.equal(dallas.latitude, 32.75878);
  assert.equal(dallas.longitude, -96.81566);
  assert.equal(dallas.sourceName, "FOX 4");

  const westPalm = byId.get("news-1a9196140f7ee720");
  assert.equal(westPalm.reviewStatus, "published");
  assert.equal(westPalm.verified, true);
  assert.equal(westPalm.outcome, "serious_injury");
  assert.equal(westPalm.severity, "critical");
  assert.equal(westPalm.fatalities, 0);
  assert.equal(westPalm.injured, 1);
  assert.equal(westPalm.victimName, null);
  assert.equal(westPalm.vehicleType, null);
  assert.equal(westPalm.driverStatus, "at_scene");
  assert.equal(westPalm.city, "West Palm Beach");
  assert.equal(westPalm.stateCode, "FL");
  assert.equal(westPalm.occurredOn, "2026-11-11");
  assert.equal(westPalm.lighting, "dusk");
  assert.match(westPalm.summary, /Madeira Court/);
  assert.match(westPalm.summary, /St\. Mary's/);
  assert.equal(westPalm.latitude, 26.7244);
  assert.equal(westPalm.longitude, -80.05484);

  const hutchinson = byId.get("news-3877274ba08b983b");
  assert.equal(hutchinson.reviewStatus, "published");
  assert.equal(hutchinson.verified, true);
  assert.equal(hutchinson.outcome, "serious_injury");
  assert.equal(hutchinson.severity, "critical");
  assert.equal(hutchinson.victimName, "Mark Francis Pedretti");
  assert.equal(hutchinson.victimAgeBand, "60\u201369");
  assert.equal(hutchinson.vehicleType, "SUV");
  assert.equal(hutchinson.helmet, "no");
  assert.equal(hutchinson.city, "Hutchinson");
  assert.equal(hutchinson.stateCode, "MN");
  assert.equal(hutchinson.occurredOn, "2026-11-11");
  assert.equal(hutchinson.lighting, "daylight");
  assert.match(hutchinson.summary, /School Road/);
  assert.equal(hutchinson.latitude, 44.89357);
  assert.equal(hutchinson.longitude, -94.39526);

  const fortRecovery = byId.get("news-6a375977f138185f");
  assert.equal(fortRecovery.reviewStatus, "pending");
  assert.equal(fortRecovery.verified, false);
  assert.equal(fortRecovery.outcome, "killed");
  assert.equal(fortRecovery.victimName, "Charles Binegar Jr.");
  assert.equal(fortRecovery.city, "Fort Recovery");
  assert.equal(fortRecovery.stateCode, "OH");
  assert.equal(fortRecovery.occurredOn, "2026-11-11");
  assert.equal(fortRecovery.vehicleType, null);
  assert.match(fortRecovery.context, /No motor vehicle was involved/);
  assert.match(fortRecovery.summary, /utility box/);
  assert.equal(fortRecovery.latitude, 40.41324);
  assert.equal(fortRecovery.longitude, -84.78141);

  const redRock = byId.get("news-8fcf092059916991");
  assert.equal(redRock.reviewStatus, "pending");
  assert.equal(redRock.verified, false);
  assert.equal(redRock.outcome, "serious_injury");
  assert.equal(redRock.city, "Red Rock Canyon");
  assert.equal(redRock.stateCode, "NV");
  assert.equal(redRock.occurredOn, "2026-11-12");
  assert.equal(redRock.vehicleType, null);
  assert.equal(redRock.latitude, null);
  assert.equal(redRock.longitude, null);
  assert.match(redRock.context, /No motor vehicle was involved/);
  assert.match(redRock.summary, /Scenic Loop/);

  const hillcrest = byId.get("news-36f6d1827d0eb368");
  assert.equal(hillcrest.reviewStatus, "pending");
  assert.equal(hillcrest.verified, false);
  assert.equal(hillcrest.city, "Hillcrest");
  assert.equal(hillcrest.stateCode, "NY");
  assert.equal(hillcrest.datePrecision, "published");
  assert.match(hillcrest.context, /injury is not stated/i);
  assert.match(hillcrest.summary, /West Eckerson Road/);
  assert.equal(hillcrest.latitude, 41.12777);
  assert.equal(hillcrest.longitude, -74.04112);

  const orion = byId.get("news-28ffd3360b1a22a3");
  assert.equal(orion.reviewStatus, "pending");
  assert.equal(orion.victimName, "John Reilly");
  assert.equal(orion.helmet, "worn");
  assert.match(orion.context, /No motor vehicle was involved/);

  const published = [miami, dallas, westPalm, hutchinson];
  assert.equal(published.filter((row) => row.outcome === "killed").length, 2);
  assert.equal(published.filter((row) => row.outcome === "serious_injury").length, 2);
  assert.ok(published.every((row) => row.verified === true && row.reviewStatus === "published"));
  assert.ok(published.every((row) => row.ingestSource === "news" && row.datePrecision === "day"));
  assert.equal(fortRecovery.reviewStatus, "pending");
  assert.equal(redRock.reviewStatus, "pending");
  assert.equal(hillcrest.reviewStatus, "pending");
  assert.equal(
    news.filter((row) => row.victimName === "Mark Francis Pedretti" || /School Road in Hutchinson/.test(row.summary))
      .length,
    1,
  );
  assert.equal(
    news.filter((row) => row.city === "Dallas" && row.occurredOn === "2026-11-11").length,
    1,
  );
  assert.equal(
    news.filter((row) => row.city === "West Palm Beach" && row.occurredOn === "2026-11-11").length,
    1,
  );

  const ids = new Set(news.map((row) => row.id));
  assert.equal(ids.size, news.length);
  const prepared = prepareImports(root);
  for (const row of [...published, fortRecovery, redRock, hillcrest]) {
    assert.ok(
      prepared.news.some((item) => item.id === row.id),
      row.id,
    );
  }
});

test("Nov 14 2026 desk sweep publishes confirmed crashes and queues the rest", () => {
  const news = JSON.parse(readFileSync(join(root, "data/crash-imports/news.json"), "utf8"));
  const byId = new Map(news.map((row) => [row.id, row]));

  const hanover = byId.get("news-5d15589fc988fc05");
  assert.equal(hanover.reviewStatus, "published");
  assert.equal(hanover.verified, true);
  assert.equal(hanover.outcome, "serious_injury");
  assert.equal(hanover.severity, "high");
  assert.equal(hanover.fatalities, 0);
  assert.equal(hanover.injured, 1);
  assert.equal(hanover.victimName, null);
  assert.equal(hanover.crashType, "hit-and-run");
  assert.equal(hanover.driverStatus, "fled");
  assert.equal(hanover.vehicleType, "SUV");
  assert.equal(hanover.city, "Hanover Township");
  assert.equal(hanover.stateCode, "PA");
  assert.equal(hanover.occurredOn, "2026-11-13");
  assert.equal(hanover.lighting, "dark");
  assert.match(hanover.summary, /Oxford Street/);
  assert.match(hanover.summary, /5:40/);
  assert.match(hanover.summary, /Nissan Rogue/);
  assert.match(hanover.context, /Luzerne|Lee Park/);
  assert.equal(hanover.latitude, 41.23242);
  assert.equal(hanover.longitude, -75.91771);
  assert.ok(news[5].occurredOn >= hanover.occurredOn);

  const osage = byId.get("news-ca26afb67b64c393");
  assert.equal(osage.reviewStatus, "published");
  assert.equal(osage.verified, true);
  assert.equal(osage.outcome, "serious_injury");
  assert.equal(osage.severity, "high");
  assert.equal(osage.fatalities, 0);
  assert.equal(osage.injured, 1);
  assert.equal(osage.victimName, "Aaron \"AJ\" Klier");
  assert.equal(osage.victimAgeBand, "10\u201319");
  assert.equal(osage.crashType, "other");
  assert.equal(osage.driverStatus, "at_scene");
  assert.equal(osage.vehicleType, "pickup");
  assert.equal(osage.city, "Osage Township");
  assert.equal(osage.stateCode, "MN");
  assert.equal(osage.occurredOn, "2026-11-12");
  assert.equal(osage.lighting, "daylight");
  assert.match(osage.summary, /County Road 123/);
  assert.match(osage.summary, /4:07/);
  assert.match(osage.summary, /Kevin Beyer/);
  assert.match(osage.context, /Highway 34/);
  assert.equal(osage.latitude, 46.90582);
  assert.equal(osage.longitude, -95.24755);
  assert.equal(osage.sourceName, "Detroit Lakes Tribune");

  const germantown = byId.get("news-5c4e1386ba1b6f79");
  assert.equal(germantown.reviewStatus, "published");
  assert.equal(germantown.verified, true);
  assert.equal(germantown.outcome, "killed");
  assert.equal(germantown.severity, "critical");
  assert.equal(germantown.fatalities, 1);
  assert.equal(germantown.injured, 0);
  assert.equal(germantown.victimName, "Dysheir M. McFadden");
  assert.equal(germantown.victimAgeBand, "20\u201329");
  assert.equal(germantown.crashType, "hit-and-run");
  assert.equal(germantown.driverStatus, "fled");
  assert.equal(germantown.vehicleType, "car");
  assert.equal(germantown.locationName, "Germantown, Philadelphia, PA");
  assert.equal(germantown.locationPrecision, "exact");
  assert.equal(germantown.city, "Philadelphia");
  assert.equal(germantown.stateCode, "PA");
  assert.equal(germantown.occurredOn, "2026-11-13");
  assert.equal(germantown.lighting, "dark");
  assert.match(germantown.summary, /Chelten Avenue/);
  assert.match(germantown.summary, /1:02/);
  assert.match(germantown.context, /Sources disagree on the device/);
  assert.match(germantown.context, /police and NBC10 say electric dirt bike/);
  assert.match(germantown.context, /6abc says illegal electric motorcycle/);
  assert.match(germantown.context, /FOX 29 says e-bike/);
  assert.equal(germantown.latitude, 40.03838);
  assert.equal(germantown.longitude, -75.17213);
  assert.equal(
    googleMapsSearchUrl({
      latitude: germantown.latitude,
      longitude: germantown.longitude,
      locationName: germantown.locationName,
      city: germantown.city,
      state: germantown.state,
    }),
    "https://www.google.com/maps/search/?api=1&query=40.03838,-75.17213",
  );

  const northAdams = byId.get("news-729dacd58b702e44");
  assert.equal(northAdams.reviewStatus, "pending");
  assert.equal(northAdams.verified, false);
  assert.equal(northAdams.outcome, "serious_injury");
  assert.equal(northAdams.severity, "high");
  assert.equal(northAdams.victimName, null);
  assert.equal(northAdams.vehicleType, "car");
  assert.equal(northAdams.city, "North Adams");
  assert.equal(northAdams.stateCode, "MA");
  assert.equal(northAdams.occurredOn, "2026-11-12");
  assert.equal(northAdams.lighting, "dark");
  assert.equal(northAdams.latitude, null);
  assert.equal(northAdams.longitude, null);
  assert.match(northAdams.context, /No moving motor vehicle was involved/);
  assert.match(northAdams.summary, /parked car/);
  assert.match(northAdams.summary, /State Street/);

  const published = [hanover, osage, germantown];
  assert.equal(published.filter((row) => row.outcome === "killed").length, 1);
  assert.equal(published.filter((row) => row.outcome === "serious_injury").length, 2);
  assert.ok(published.every((row) => row.verified === true && row.reviewStatus === "published"));
  assert.ok(published.every((row) => row.ingestSource === "news" && row.datePrecision === "day"));
  assert.equal(northAdams.reviewStatus, "pending");
  assert.equal(
    news.filter((row) => row.victimName === "Dysheir M. McFadden" || /East Chelten Avenue near Baynton/.test(row.summary))
      .length,
    1,
  );
  assert.equal(
    news.filter((row) => row.city === "Hanover Township" && row.occurredOn === "2026-11-13").length,
    1,
  );
  assert.equal(
    news.filter((row) => row.city === "Osage Township" && row.occurredOn === "2026-11-12").length,
    1,
  );
  assert.equal(
    news.filter((row) => /220th/.test(row.summary) && row.city === "Torrance").length,
    0,
  );

  const ids = new Set(news.map((row) => row.id));
  assert.equal(ids.size, news.length);
  const prepared = prepareImports(root);
  for (const row of [...published, germantown, northAdams]) {
    assert.ok(
      prepared.news.some((item) => item.id === row.id),
      row.id,
    );
  }
});

test("Nov 15 2026 desk sweep publishes the Mobile hit-and-run and the New Brunswick e-bike crash", () => {
  const news = JSON.parse(readFileSync(join(root, "data/crash-imports/news.json"), "utf8"));
  const byId = new Map(news.map((row) => [row.id, row]));

  const ensor = byId.get("news-79b876e0b806582a");
  assert.equal(ensor.reviewStatus, "published");
  assert.equal(ensor.verified, true);
  assert.equal(ensor.ingestSource, "news");
  assert.equal(ensor.outcome, "killed");
  assert.equal(ensor.severity, "critical");
  assert.equal(ensor.fatalities, 1);
  assert.equal(ensor.injured, 0);
  assert.equal(ensor.victimName, "John Ensor Jr.");
  assert.equal(ensor.crashType, "hit-and-run");
  assert.equal(ensor.driverStatus, "fled");
  assert.equal(ensor.vehicleType, "GMC Yukon towing a boat");
  assert.equal(ensor.city, "Mobile");
  assert.equal(ensor.stateCode, "AL");
  assert.equal(ensor.region, "South");
  assert.equal(ensor.occurredOn, "2026-10-27");
  assert.equal(ensor.datePrecision, "day");
  assert.equal(ensor.lighting, "dark");
  assert.equal(ensor.roadwayType, "Old Pascagoula Road");
  assert.match(ensor.summary, /Horse Shoe Lane/);
  assert.match(ensor.summary, /from behind/);
  assert.match(ensor.summary, /west/);
  assert.match(ensor.summary, /convenience store/);
  assert.match(ensor.summary, /Oct\. 28/);
  assert.match(ensor.summary, /impounded/);
  assert.match(ensor.context, /first reported Nov\. 13 from a crash report/);
  assert.match(ensor.context, /Lighting was dark/);
  assert.match(ensor.context, /South Alabama News/);
  assert.match(ensor.context, /no charges/);
  assert.equal(ensor.latitude, 30.56099);
  assert.equal(ensor.longitude, -88.22108);
  assert.equal(ensor.locationPrecision, "town");
  assert.equal(ensor.sourceName, "FOX10 News");
  assert.equal(
    ensor.sourceUrl,
    "https://www.fox10tv.com/2026/11/13/alea-driver-hit-killed-bicyclist-old-pascagoula-road-then-left-scene/",
  );
  assert.ok(news[5].occurredOn >= "2026-11-13");

  const southerland = byId.get("news-aca788ed0c5a84c7");
  assert.equal(southerland.reviewStatus, "published");
  assert.equal(southerland.verified, true);
  assert.equal(southerland.ingestSource, "news");
  assert.equal(southerland.outcome, "killed");
  assert.equal(southerland.severity, "critical");
  assert.equal(southerland.fatalities, 1);
  assert.equal(southerland.injured, 0);
  assert.equal(southerland.victimName, "Gary Southerland");
  assert.equal(southerland.victimAgeBand, "50\u201359");
  assert.equal(southerland.crashType, "other");
  assert.equal(southerland.driverStatus, "at_scene");
  assert.equal(southerland.vehicleType, "car");
  assert.equal(southerland.city, "New Brunswick");
  assert.equal(southerland.stateCode, "NJ");
  assert.equal(southerland.region, "Northeast");
  assert.equal(southerland.occurredOn, "2026-11-08");
  assert.equal(southerland.datePrecision, "day");
  assert.equal(southerland.lighting, "dark");
  assert.equal(southerland.roadwayType, "Jersey Avenue");
  assert.match(southerland.summary, /200 block/);
  assert.match(southerland.summary, /7:17/);
  assert.match(southerland.summary, /electric bicycle/);
  assert.match(southerland.summary, /stopped/);
  assert.match(southerland.summary, /No charges/);
  assert.match(southerland.context, /motor vehicle was involved/);
  assert.equal(southerland.latitude, 40.48743);
  assert.equal(southerland.longitude, -74.45873);
  assert.equal(southerland.locationPrecision, "town");
  assert.equal(southerland.sourceName, "NJ.com");
  assert.equal(
    southerland.sourceUrl,
    "https://www.nj.com/middlesex/2026/11/a-man-died-after-falling-off-an-e-bike-and-being-hit-by-a-car-police-say.html",
  );

  const published = [ensor, southerland];
  assert.equal(published.filter((row) => row.outcome === "killed").length, 2);
  assert.ok(published.every((row) => row.verified === true && row.reviewStatus === "published"));
  assert.ok(published.every((row) => row.ingestSource === "news" && row.datePrecision === "day"));
  assert.equal(
    news.filter((row) => row.victimName === "John Ensor Jr." || /Old Pascagoula Road/.test(row.summary))
      .length,
    1,
  );
  assert.equal(
    news.filter((row) => row.victimName === "Gary Southerland" || /200 block of Jersey Avenue/.test(row.summary))
      .length,
    1,
  );

  const ids = new Set(news.map((row) => row.id));
  assert.equal(ids.size, news.length);
  const prepared = prepareImports(root);
  for (const row of published) {
    assert.ok(
      prepared.news.some((item) => item.id === row.id),
      row.id,
    );
  }
});

test("Nov 16 2026 desk sweep publishes the Chico death and the Commerce injury and queues Coral Springs", () => {
  const news = JSON.parse(readFileSync(join(root, "data/crash-imports/news.json"), "utf8"));
  const byId = new Map(news.map((row) => [row.id, row]));

  const commerce = byId.get("news-bc32d33e7a38cd84");
  assert.equal(commerce.reviewStatus, "published");
  assert.equal(commerce.verified, true);
  assert.equal(commerce.ingestSource, "news");
  assert.equal(commerce.outcome, "serious_injury");
  assert.equal(commerce.severity, "critical");
  assert.equal(commerce.fatalities, 0);
  assert.equal(commerce.injured, 1);
  assert.equal(commerce.victimName, null);
  assert.equal(commerce.crashType, "intersection");
  assert.equal(commerce.driverStatus, "unknown");
  assert.equal(commerce.vehicleType, null);
  assert.equal(commerce.city, "Commerce");
  assert.equal(commerce.stateCode, "CA");
  assert.equal(commerce.region, "West");
  assert.equal(commerce.occurredOn, "2026-11-15");
  assert.equal(commerce.datePrecision, "day");
  assert.equal(commerce.lighting, "daylight");
  assert.equal(commerce.roadwayType, "Telegraph Road");
  assert.match(commerce.summary, /12:20/);
  assert.match(commerce.summary, /Atlantic Boulevard/);
  assert.match(commerce.summary, /traumatic injuries/);
  assert.match(commerce.summary, /Los Angeles General/);
  assert.match(commerce.context, /not a surveyed crash coordinate/);
  assert.equal(commerce.latitude, 34.00793);
  assert.equal(commerce.longitude, -118.15667);
  assert.equal(commerce.locationPrecision, "town");
  assert.equal(commerce.sourceName, "MyNewsLA");
  assert.equal(
    commerce.sourceUrl,
    "https://mynewsla.com/business/2026/11/15/bicyclist-suffers-traumatic-injuries-in-crash-with-vehicle-in-commerce/",
  );
  assert.ok(news.some((row) => row.id === commerce.id));

  const chico = byId.get("news-3dd23b784e9c2124");
  assert.equal(chico.reviewStatus, "published");
  assert.equal(chico.verified, true);
  assert.equal(chico.ingestSource, "news");
  assert.equal(chico.outcome, "killed");
  assert.equal(chico.severity, "critical");
  assert.equal(chico.fatalities, 1);
  assert.equal(chico.injured, 0);
  assert.equal(chico.victimName, null);
  assert.equal(chico.crashType, "other");
  assert.equal(chico.driverStatus, "unknown");
  assert.equal(chico.vehicleType, "car");
  assert.equal(chico.city, "Chico");
  assert.equal(chico.stateCode, "CA");
  assert.equal(chico.region, "West");
  assert.equal(chico.occurredOn, "2026-11-14");
  assert.equal(chico.datePrecision, "day");
  assert.equal(chico.lighting, "dark");
  assert.equal(chico.roadwayType, "Nord Avenue");
  assert.match(chico.summary, /900 block of Nord Avenue/);
  assert.match(chico.summary, /8:33/);
  assert.match(chico.summary, /Major Accident Investigation Team/);
  assert.match(chico.summary, /897-4974/);
  assert.match(chico.context, /not a surveyed crash coordinate/);
  assert.match(chico.context, /Pacific Attorney Group/);
  assert.equal(chico.latitude, 39.73052);
  assert.equal(chico.longitude, -121.85757);
  assert.equal(chico.locationPrecision, "town");
  assert.equal(chico.sourceName, "Action News Now");
  assert.equal(
    chico.sourceUrl,
    "https://www.actionnewsnow.com/news/butte-county/chico-cyclist-dies-after-being-hit-on-nord-avenue/article_80460dc6-c5ea-4e01-9aec-f0627abb304b.html",
  );

  const coral = byId.get("news-d8890629e2b81dfa");
  assert.equal(coral.reviewStatus, "pending");
  assert.equal(coral.verified, false);
  assert.equal(coral.ingestSource, "news");
  assert.equal(coral.outcome, "serious_injury");
  assert.equal(coral.severity, "moderate");
  assert.equal(coral.fatalities, 0);
  assert.equal(coral.injured, 1);
  assert.equal(coral.victimName, null);
  assert.equal(coral.crashType, "hit-and-run");
  assert.equal(coral.driverStatus, "charged");
  assert.equal(coral.vehicleType, "SUV");
  assert.equal(coral.city, "Coral Springs");
  assert.equal(coral.stateCode, "FL");
  assert.equal(coral.region, "South");
  assert.equal(coral.occurredOn, "2026-11-12");
  assert.equal(coral.datePrecision, "approximate");
  assert.equal(coral.lighting, null);
  assert.equal(coral.roadwayType, "Northwest 39th Street");
  assert.match(coral.summary, /Florencio Anton Quijada Brito/);
  assert.match(coral.summary, /aggravated battery/);
  assert.match(coral.summary, /sidewalk/);
  assert.match(coral.summary, /Broward Health Coral Springs/);
  assert.match(coral.context, /exact crash date is not stated/i);
  assert.match(coral.context, /intentional assault/i);
  assert.match(coral.context, /not a surveyed crash coordinate/);
  assert.equal(coral.latitude, 26.27864);
  assert.equal(coral.longitude, -80.2796);
  assert.equal(coral.locationPrecision, "town");
  assert.equal(coral.sourceName, "Coral Springs Talk");
  assert.equal(
    coral.sourceUrl,
    "https://coralspringstalk.com/coral-springs-hit-and-run-e-bike-rider-neighborhood-chase-63202",
  );

  const published = [commerce, chico];
  assert.equal(published.filter((row) => row.outcome === "killed").length, 1);
  assert.equal(published.filter((row) => row.outcome === "serious_injury").length, 1);
  assert.ok(published.every((row) => row.verified === true && row.reviewStatus === "published"));
  assert.ok(published.every((row) => row.ingestSource === "news" && row.datePrecision === "day"));
  assert.equal(coral.reviewStatus, "pending");
  assert.equal(
    news.filter((row) => row.city === "Chico" && row.occurredOn === "2026-11-14").length,
    1,
  );
  assert.equal(
    news.filter((row) => row.city === "Commerce" && row.occurredOn === "2026-11-15").length,
    1,
  );
  assert.equal(
    news.filter((row) => /Florencio Anton Quijada Brito/.test(row.summary)).length,
    1,
  );
  assert.equal(
    news.filter((row) => /900 block of Nord Avenue/.test(row.summary)).length,
    1,
  );

  const ids = new Set(news.map((row) => row.id));
  assert.equal(ids.size, news.length);
  const prepared = prepareImports(root);
  for (const row of [...published, coral]) {
    assert.ok(
      prepared.news.some((item) => item.id === row.id),
      row.id,
    );
  }
});

test("Nov 17 2026 desk sweep publishes six injuries and queues the Riverside extrication", () => {
  const news = JSON.parse(readFileSync(join(root, "data/crash-imports/news.json"), "utf8"));
  const byId = new Map(news.map((row) => [row.id, row]));

  const fallsChurch = byId.get("news-e38d3d84143dcb10");
  assert.equal(fallsChurch.reviewStatus, "published");
  assert.equal(fallsChurch.verified, true);
  assert.equal(fallsChurch.ingestSource, "news");
  assert.equal(fallsChurch.outcome, "killed");
  assert.equal(fallsChurch.severity, "critical");
  assert.equal(fallsChurch.fatalities, 1);
  assert.equal(fallsChurch.injured, 0);
  assert.equal(fallsChurch.victimName, "Nicholas Filbert");
  assert.equal(fallsChurch.crashType, "intersection");
  assert.equal(fallsChurch.driverStatus, "at_scene");
  assert.equal(fallsChurch.vehicleType, "car");
  assert.equal(fallsChurch.helmet, "no");
  assert.equal(fallsChurch.city, "East Falls Church");
  assert.equal(fallsChurch.stateCode, "VA");
  assert.equal(fallsChurch.region, "South");
  assert.equal(fallsChurch.occurredOn, "2026-11-16");
  assert.equal(fallsChurch.datePrecision, "day");
  assert.equal(fallsChurch.lighting, "dark");
  assert.equal(fallsChurch.roadwayType, "Washington Boulevard");
  assert.match(fallsChurch.summary, /8 p\.m\./);
  assert.match(fallsChurch.summary, /Langston Boulevard/);
  assert.match(fallsChurch.summary, /against the light/);
  assert.match(fallsChurch.context, /not a surveyed crash coordinate/);
  assert.equal(fallsChurch.latitude, 38.88824);
  assert.equal(fallsChurch.longitude, -77.16105);
  assert.equal(fallsChurch.locationPrecision, "town");
  assert.equal(fallsChurch.sourceName, "ARLnow");
  assert.equal(
    fallsChurch.sourceUrl,
    "https://www.arlnow.com/2026/11/16/breaking-bicyclist-struck-critically-injured-in-east-falls-church/",
  );
  assert.ok(news[5].occurredOn >= fallsChurch.occurredOn);

  const litchfield = byId.get("news-b18388dab5aaea06");
  assert.equal(litchfield.reviewStatus, "published");
  assert.equal(litchfield.verified, true);
  assert.equal(litchfield.outcome, "serious_injury");
  assert.equal(litchfield.severity, "critical");
  assert.equal(litchfield.fatalities, 0);
  assert.equal(litchfield.injured, 1);
  assert.equal(litchfield.victimName, null);
  assert.equal(litchfield.vehicleType, "car");
  assert.equal(litchfield.city, "Litchfield");
  assert.equal(litchfield.stateCode, "CT");
  assert.equal(litchfield.occurredOn, "2026-11-16");
  assert.equal(litchfield.lighting, "dusk");
  assert.equal(litchfield.roadwayType, "Route 118");
  assert.match(litchfield.summary, /4:58/);
  assert.match(litchfield.summary, /life-threatening/);
  assert.match(litchfield.context, /subscription-only/);
  assert.equal(litchfield.latitude, 41.74603);
  assert.equal(litchfield.longitude, -73.17553);
  assert.equal(litchfield.sourceName, "Litchfield.bz");
  assert.equal(
    litchfield.sourceUrl,
    "https://litchfield.bz/2026/11/16/bicyclist-critical-after-being-hit-by-vehicle/",
  );

  const hyannis = byId.get("news-81cc1d0ccf63374b");
  assert.equal(hyannis.reviewStatus, "published");
  assert.equal(hyannis.verified, true);
  assert.equal(hyannis.outcome, "serious_injury");
  assert.equal(hyannis.severity, "critical");
  assert.equal(hyannis.injured, 1);
  assert.equal(hyannis.victimName, null);
  assert.equal(hyannis.vehicleType, null);
  assert.equal(hyannis.city, "Hyannis");
  assert.equal(hyannis.stateCode, "MA");
  assert.equal(hyannis.occurredOn, "2026-11-16");
  assert.equal(hyannis.roadwayType, "South Street");
  assert.match(hyannis.summary, /Pine Avenue/);
  assert.match(hyannis.summary, /Cape Cod Hospital/);
  assert.match(hyannis.context, /Yarmouth Road/);
  assert.equal(hyannis.latitude, 41.64923);
  assert.equal(hyannis.longitude, -70.28766);
  assert.equal(hyannis.sourceName, "Hyannis News");

  const bagley = byId.get("news-42f0fedc2a63a584");
  assert.equal(bagley.reviewStatus, "published");
  assert.equal(bagley.verified, true);
  assert.equal(bagley.outcome, "serious_injury");
  assert.equal(bagley.severity, "high");
  assert.equal(bagley.injured, 1);
  assert.equal(bagley.victimName, "Shawn Mitchell Bagley");
  assert.equal(bagley.victimAgeBand, "20\u201329");
  assert.equal(bagley.crashType, "hit-from-behind");
  assert.equal(bagley.vehicleType, "pickup");
  assert.equal(bagley.city, "Kasota Township");
  assert.equal(bagley.stateCode, "MN");
  assert.equal(bagley.region, "Midwest");
  assert.equal(bagley.occurredOn, "2026-11-15");
  assert.equal(bagley.latitude, null);
  assert.equal(bagley.longitude, null);
  assert.match(bagley.summary, /Marcus Duane Mutschler/);
  assert.match(bagley.summary, /Ram 1500/);
  assert.match(bagley.context, /no pin/i);
  assert.equal(bagley.sourceName, "St. Peter Herald");

  const farmingville = byId.get("news-9d949016c34512bb");
  assert.equal(farmingville.reviewStatus, "published");
  assert.equal(farmingville.verified, true);
  assert.equal(farmingville.outcome, "serious_injury");
  assert.equal(farmingville.severity, "high");
  assert.equal(farmingville.injured, 1);
  assert.equal(farmingville.victimName, null);
  assert.equal(farmingville.vehicleType, "car");
  assert.equal(farmingville.city, "Farmingville");
  assert.equal(farmingville.stateCode, "NY");
  assert.equal(farmingville.occurredOn, "2026-11-14");
  assert.equal(farmingville.roadwayType, "Horseblock Road");
  assert.match(farmingville.summary, /Stop & Shop/);
  assert.match(farmingville.summary, /Stony Brook/);
  assert.equal(farmingville.latitude, 40.83006);
  assert.equal(farmingville.longitude, -73.02129);
  assert.equal(farmingville.sourceName, "Patch");

  const sterling = byId.get("news-3c1bf442a900adaa");
  assert.equal(sterling.reviewStatus, "published");
  assert.equal(sterling.verified, true);
  assert.equal(sterling.outcome, "serious_injury");
  assert.equal(sterling.severity, "high");
  assert.equal(sterling.fatalities, 0);
  assert.equal(sterling.injured, 1);
  assert.equal(sterling.victimName, null);
  assert.equal(sterling.victimAgeBand, null);
  assert.equal(sterling.crashType, "hit-and-run");
  assert.equal(sterling.driverStatus, "charged");
  assert.equal(sterling.helmet, "yes");
  assert.equal(sterling.vehicleType, null);
  assert.equal(sterling.city, "Sterling Ranch");
  assert.equal(sterling.stateCode, "CO");
  assert.equal(sterling.region, "West");
  assert.equal(sterling.occurredOn, "2026-11-13");
  assert.equal(sterling.roadwayType, "Middle Fork Street");
  assert.match(sterling.summary, /Emily Nicholls/);
  assert.match(sterling.summary, /minor/);
  assert.match(sterling.context, /John Adams Academy/);
  assert.equal(sterling.latitude, 39.48354);
  assert.equal(sterling.longitude, -105.04219);
  assert.equal(sterling.sourceName, "CBS Colorado");
  assert.equal(
    sterling.sourceUrl,
    "https://www.cbsnews.com/colorado/news/colorado-deputies-arrest-hit-run-suspect-child-riding-bicycle-sterling-ranch/",
  );

  const riverside = byId.get("news-1dc762c9a53c8267");
  assert.equal(riverside.reviewStatus, "pending");
  assert.equal(riverside.verified, false);
  assert.equal(riverside.outcome, "serious_injury");
  assert.equal(riverside.severity, "moderate");
  assert.equal(riverside.injured, 1);
  assert.equal(riverside.victimName, null);
  assert.equal(riverside.city, "Riverside");
  assert.equal(riverside.stateCode, "CA");
  assert.equal(riverside.occurredOn, "2026-11-14");
  assert.match(riverside.summary, /RIV 26-43190/);
  assert.match(riverside.context, /bicycle or was on foot/i);
  assert.match(riverside.context, /David Perry/);
  assert.equal(riverside.latitude, 33.92756);
  assert.equal(riverside.longitude, -117.41984);
  assert.equal(riverside.sourceName, "Riverside Fire Department");
  assert.equal(riverside.sourceUrl, "https://riversideca.gov/fire/incident/adams-street-incident");

  const published = [fallsChurch, litchfield, hyannis, bagley, farmingville, sterling];
  assert.equal(published.filter((row) => row.outcome === "killed").length, 1);
  assert.equal(published.filter((row) => row.outcome === "serious_injury").length, 5);
  assert.ok(published.every((row) => row.verified === true && row.reviewStatus === "published"));
  assert.ok(published.every((row) => row.ingestSource === "news" && row.datePrecision === "day"));
  assert.equal(riverside.reviewStatus, "pending");
  assert.equal(
    news.filter((row) => row.city === "Chico" && row.occurredOn === "2026-11-14").length,
    1,
  );
  assert.equal(
    news.filter((row) => row.city === "Commerce" && row.occurredOn === "2026-11-15").length,
    1,
  );
  assert.equal(news.filter((row) => row.victimName === "Shawn Mitchell Bagley").length, 1);
  assert.equal(news.filter((row) => /Emily Nicholls/.test(row.summary)).length, 1);

  const ids = new Set(news.map((row) => row.id));
  assert.equal(ids.size, news.length);
  const prepared = prepareImports(root);
  for (const row of [...published, riverside]) {
    assert.ok(
      prepared.news.some((item) => item.id === row.id),
      row.id,
    );
  }
});

test("Nov 18 2026 desk sweep records the East Falls Church death and publishes the confirmed crashes", () => {
  const news = JSON.parse(readFileSync(join(root, "data/crash-imports/news.json"), "utf8"));
  const byId = new Map(news.map((row) => [row.id, row]));

  const fallsChurch = byId.get("news-e38d3d84143dcb10");
  assert.equal(fallsChurch.reviewStatus, "published");
  assert.equal(fallsChurch.verified, true);
  assert.equal(fallsChurch.outcome, "killed");
  assert.equal(fallsChurch.severity, "critical");
  assert.equal(fallsChurch.fatalities, 1);
  assert.equal(fallsChurch.injured, 0);
  assert.equal(fallsChurch.victimName, "Nicholas Filbert");
  assert.equal(fallsChurch.occurredOn, "2026-11-16");
  assert.equal(fallsChurch.city, "East Falls Church");
  assert.match(fallsChurch.summary, /pronounced dead/);
  assert.match(fallsChurch.summary, /against the light/);
  assert.match(fallsChurch.context, /not released|withholding his name/i);
  assert.equal(fallsChurch.sourceName, "ARLnow");

  const vegas = byId.get("news-5fef14190928d963");
  assert.equal(vegas.reviewStatus, "published");
  assert.equal(vegas.verified, true);
  assert.equal(vegas.ingestSource, "news");
  assert.equal(vegas.outcome, "serious_injury");
  assert.equal(vegas.severity, "low");
  assert.equal(vegas.fatalities, 0);
  assert.equal(vegas.injured, 1);
  assert.equal(vegas.victimName, null);
  assert.equal(vegas.crashType, "intersection");
  assert.equal(vegas.city, "Las Vegas");
  assert.equal(vegas.stateCode, "NV");
  assert.equal(vegas.region, "West");
  assert.equal(vegas.occurredOn, "2026-11-17");
  assert.equal(vegas.datePrecision, "day");
  assert.equal(vegas.lighting, "dusk");
  assert.equal(vegas.roadwayType, "Cactus Avenue");
  assert.match(vegas.summary, /4:41/);
  assert.match(vegas.summary, /Jones Boulevard/);
  assert.match(vegas.summary, /minor injuries/);
  assert.match(vegas.context, /not a surveyed crash coordinate/);
  assert.equal(vegas.latitude, 35.99867);
  assert.equal(vegas.longitude, -115.22551);
  assert.equal(vegas.locationPrecision, "town");
  assert.equal(vegas.sourceName, "KSNV");
  assert.ok(news[5].occurredOn >= vegas.occurredOn);

  const kailua = byId.get("news-060592f408cd3777");
  assert.equal(kailua.reviewStatus, "published");
  assert.equal(kailua.verified, true);
  assert.equal(kailua.outcome, "serious_injury");
  assert.equal(kailua.severity, "high");
  assert.equal(kailua.fatalities, 0);
  assert.equal(kailua.injured, 1);
  assert.equal(kailua.victimName, null);
  assert.equal(kailua.victimAgeBand, "10\u201319");
  assert.equal(kailua.helmet, "no");
  assert.equal(kailua.vehicleType, "bus");
  assert.equal(kailua.city, "Kailua");
  assert.equal(kailua.stateCode, "HI");
  assert.equal(kailua.region, "West");
  assert.equal(kailua.occurredOn, "2026-11-17");
  assert.equal(kailua.roadwayType, "North Kainalu Drive");
  assert.match(kailua.summary, /school bus/);
  assert.match(kailua.summary, /Ohana Street/);
  assert.equal(kailua.latitude, 21.39774);
  assert.equal(kailua.longitude, -157.73963);
  assert.equal(kailua.locationPrecision, "town");
  assert.equal(kailua.sourceName, "KITV");

  const kaufman = byId.get("news-bd8554394fb0d6eb");
  assert.equal(kaufman.reviewStatus, "published");
  assert.equal(kaufman.verified, true);
  assert.equal(kaufman.outcome, "killed");
  assert.equal(kaufman.severity, "critical");
  assert.equal(kaufman.fatalities, 1);
  assert.equal(kaufman.injured, 0);
  assert.equal(kaufman.victimName, null);
  assert.equal(kaufman.crashType, "hit-from-behind");
  assert.equal(kaufman.vehicleType, "car");
  assert.equal(kaufman.city, "Kaufman");
  assert.equal(kaufman.stateCode, "TX");
  assert.equal(kaufman.region, "South");
  assert.equal(kaufman.occurredOn, "2026-11-16");
  assert.equal(kaufman.roadwayType, "State Highway 243");
  assert.match(kaufman.summary, /Ford Escape/);
  assert.match(kaufman.summary, /7 a\.m\./);
  assert.match(kaufman.context, /pedestrian/);
  assert.equal(kaufman.latitude, 32.58678);
  assert.equal(kaufman.longitude, -96.30868);
  assert.equal(kaufman.locationPrecision, "town");
  assert.equal(kaufman.sourceName, "WFAA");

  const frisby = byId.get("news-23564ce1aef1987b");
  assert.equal(frisby.reviewStatus, "published");
  assert.equal(frisby.verified, true);
  assert.equal(frisby.outcome, "killed");
  assert.equal(frisby.severity, "critical");
  assert.equal(frisby.fatalities, 1);
  assert.equal(frisby.injured, 0);
  assert.equal(frisby.victimName, "Skye Tyler Frisby");
  assert.equal(frisby.victimAgeBand, "20\u201329");
  assert.equal(frisby.helmet, "no");
  assert.equal(frisby.vehicleType, "SUV");
  assert.equal(frisby.crashType, "intersection");
  assert.equal(frisby.driverStatus, "at_scene");
  assert.equal(frisby.city, "Lake Worth Beach");
  assert.equal(frisby.stateCode, "FL");
  assert.equal(frisby.occurredOn, "2026-11-13");
  assert.equal(frisby.lighting, "dark");
  assert.equal(frisby.roadwayType, "Lake Avenue");
  assert.match(frisby.summary, /Cycrown/);
  assert.match(frisby.summary, /windshield/);
  assert.match(frisby.summary, /Nov\. 16/);
  assert.equal(frisby.latitude, 26.61608);
  assert.equal(frisby.longitude, -80.06326);
  assert.equal(frisby.locationPrecision, "town");
  assert.equal(frisby.sourceName, "WPEC");

  const grass = byId.get("news-baca9b65a1a7bd92");
  assert.equal(grass.reviewStatus, "published");
  assert.equal(grass.verified, true);
  assert.equal(grass.outcome, "killed");
  assert.equal(grass.severity, "critical");
  assert.equal(grass.fatalities, 1);
  assert.equal(grass.injured, 0);
  assert.equal(grass.victimName, null);
  assert.equal(grass.victimAgeBand, "80\u201389");
  assert.equal(grass.crashType, "hit-and-run");
  assert.equal(grass.driverStatus, "fled");
  assert.equal(grass.vehicleType, "minivan");
  assert.equal(grass.city, "Grass Valley");
  assert.equal(grass.stateCode, "CA");
  assert.equal(grass.region, "West");
  assert.equal(grass.occurredOn, "2026-11-11");
  assert.equal(grass.roadwayType, "Brunswick Road");
  assert.match(grass.summary, /Burma Road/);
  assert.match(grass.summary, /Mazda MPV/);
  assert.match(grass.context, /did not name/);
  assert.equal(grass.latitude, 39.19881);
  assert.equal(grass.longitude, -121.01075);
  assert.equal(grass.locationPrecision, "town");
  assert.equal(grass.sourceName, "The Union");

  const mcgraw = byId.get("news-034d6f9a904fa4d2");
  assert.equal(mcgraw.reviewStatus, "published");
  assert.equal(mcgraw.verified, true);
  assert.equal(mcgraw.outcome, "killed");
  assert.equal(mcgraw.severity, "critical");
  assert.equal(mcgraw.fatalities, 1);
  assert.equal(mcgraw.injured, 0);
  assert.equal(mcgraw.victimName, "Sheila S. Smith-McGraw");
  assert.equal(mcgraw.victimAgeBand, "50\u201359");
  assert.equal(mcgraw.vehicleType, "SUV");
  assert.equal(mcgraw.city, "Rio Grande");
  assert.equal(mcgraw.stateCode, "NJ");
  assert.equal(mcgraw.region, "Northeast");
  assert.equal(mcgraw.occurredOn, "2026-11-10");
  assert.equal(mcgraw.roadwayType, "Route 47");
  assert.match(mcgraw.summary, /Hawthorne Drive/);
  assert.match(mcgraw.summary, /Chevrolet Trax/);
  assert.match(mcgraw.context, /Sheila S\. McGraw/);
  assert.equal(mcgraw.latitude, 39.01904);
  assert.equal(mcgraw.longitude, -74.88734);
  assert.equal(mcgraw.locationPrecision, "town");
  assert.equal(mcgraw.sourceName, "NJ.com");

  const elkGrove = byId.get("news-6ee8392311b134eb");
  assert.equal(elkGrove.reviewStatus, "published");
  assert.equal(elkGrove.outcome, "serious_injury");
  assert.equal(elkGrove.fatalities, 0);
  assert.equal(elkGrove.injured, 1);
  assert.equal(elkGrove.city, "Elk Grove");
  assert.equal(elkGrove.occurredOn, "2026-11-05");
  assert.equal(elkGrove.roadwayType, "Willard Parkway");
  assert.equal(
    news.filter((row) => row.city === "Elk Grove" && row.occurredOn === "2026-11-05").length,
    1,
  );

  const bagley = byId.get("news-42f0fedc2a63a584");
  assert.equal(bagley.reviewStatus, "published");
  assert.equal(bagley.victimName, "Shawn Mitchell Bagley");
  assert.equal(bagley.city, "Kasota Township");
  assert.equal(bagley.occurredOn, "2026-11-15");
  assert.equal(news.filter((row) => row.victimName === "Shawn Mitchell Bagley").length, 1);
  assert.equal(news.filter((row) => row.city === "Saint Peter" || row.city === "St. Peter").length, 0);

  const published = [vegas, kailua, kaufman, frisby, grass, mcgraw];
  assert.equal(published.filter((row) => row.outcome === "killed").length, 4);
  assert.equal(published.filter((row) => row.outcome === "serious_injury").length, 2);
  assert.ok(published.every((row) => row.verified === true && row.reviewStatus === "published"));
  assert.ok(published.every((row) => row.ingestSource === "news" && row.datePrecision === "day"));
  assert.equal(news.filter((row) => row.victimName === "Skye Tyler Frisby").length, 1);
  assert.equal(news.filter((row) => row.victimName === "Sheila S. Smith-McGraw").length, 1);
  assert.equal(news.filter((row) => row.city === "Grass Valley" && row.occurredOn === "2026-11-11").length, 1);
  assert.equal(news.filter((row) => row.city === "Las Vegas" && row.occurredOn === "2026-11-17").length, 1);

  const ids = new Set(news.map((row) => row.id));
  assert.equal(ids.size, news.length);
  const prepared = prepareImports(root);
  for (const row of [...published, fallsChurch]) {
    assert.ok(
      prepared.news.some((item) => item.id === row.id),
      row.id,
    );
  }
});

test("Nov 19 2026 desk sweep publishes confirmed crashes and queues the unclear ones", () => {
  const news = JSON.parse(readFileSync(join(root, "data/crash-imports/news.json"), "utf8"));
  const byId = new Map(news.map((row) => [row.id, row]));

  const bay = byId.get("news-4eab62cfdd23f147");
  assert.equal(bay.reviewStatus, "published");
  assert.equal(bay.verified, true);
  assert.equal(bay.ingestSource, "news");
  assert.equal(bay.outcome, "killed");
  assert.equal(bay.severity, "critical");
  assert.equal(bay.fatalities, 1);
  assert.equal(bay.injured, 0);
  assert.equal(bay.victimName, null);
  assert.equal(bay.victimAgeBand, "50\u201359");
  assert.equal(bay.crashType, "right-hook");
  assert.equal(bay.vehicleType, "flatbed truck");
  assert.equal(bay.city, "Panama City Beach");
  assert.equal(bay.stateCode, "FL");
  assert.equal(bay.region, "South");
  assert.equal(bay.occurredOn, "2026-11-18");
  assert.equal(bay.datePrecision, "day");
  assert.equal(bay.lighting, "daylight");
  assert.equal(bay.roadwayType, "Panama City Beach Parkway");
  assert.match(bay.summary, /58-year-old/);
  assert.match(bay.summary, /Marianna/);
  assert.match(bay.summary, /North Lakeshore Drive/);
  assert.match(bay.summary, /not released/);
  assert.match(bay.context, /not a surveyed crash coordinate/);
  assert.equal(bay.latitude, 30.24402);
  assert.equal(bay.longitude, -85.91992);
  assert.equal(bay.locationPrecision, "town");
  assert.equal(bay.sourceName, "WJHG");
  assert.ok(news[5].occurredOn >= bay.occurredOn);
  assert.equal(
    googleMapsSearchUrl({
      latitude: bay.latitude,
      longitude: bay.longitude,
      locationName: bay.locationName,
      city: bay.city,
      state: bay.state,
    }),
    "https://www.google.com/maps/search/?api=1&query=30.24402,-85.91992",
  );

  const pell = byId.get("news-704cc17e00e63d4a");
  assert.equal(pell.reviewStatus, "published");
  assert.equal(pell.verified, true);
  assert.equal(pell.outcome, "serious_injury");
  assert.equal(pell.severity, "critical");
  assert.equal(pell.fatalities, 0);
  assert.equal(pell.injured, 1);
  assert.equal(pell.victimName, null);
  assert.equal(pell.crashType, "intersection");
  assert.equal(pell.driverStatus, "at_scene");
  assert.equal(pell.vehicleType, "car");
  assert.equal(pell.city, "Pell City");
  assert.equal(pell.stateCode, "AL");
  assert.equal(pell.region, "South");
  assert.equal(pell.occurredOn, "2026-11-18");
  assert.equal(pell.roadwayType, "US 231");
  assert.match(pell.summary, /5:30 p\.m\./);
  assert.match(pell.summary, /UAB Hospital/);
  assert.match(pell.context, /Huddle House/);
  assert.match(pell.context, /Martin Street North/);
  assert.equal(pell.latitude, 33.59007);
  assert.equal(pell.longitude, -86.28136);
  assert.equal(pell.sourceName, "WBRC");

  const sycamore = byId.get("news-5685d58338580569");
  assert.equal(sycamore.reviewStatus, "published");
  assert.equal(sycamore.verified, true);
  assert.equal(sycamore.outcome, "serious_injury");
  assert.equal(sycamore.severity, "high");
  assert.equal(sycamore.injured, 1);
  assert.equal(sycamore.victimName, null);
  assert.equal(sycamore.vehicleType, "car");
  assert.equal(sycamore.city, "Sycamore");
  assert.equal(sycamore.stateCode, "IL");
  assert.equal(sycamore.region, "Midwest");
  assert.equal(sycamore.occurredOn, "2026-11-18");
  assert.equal(sycamore.roadwayType, "DeKalb Avenue");
  assert.match(sycamore.summary, /McDonald's/);
  assert.match(sycamore.summary, /1660 DeKalb/);
  assert.match(sycamore.context, /over 60/);
  assert.equal(sycamore.latitude, 41.97396);
  assert.equal(sycamore.longitude, -88.71695);
  assert.equal(sycamore.sourceName, "Shaw Local");

  const peterson = byId.get("news-b51747213632553d");
  assert.equal(peterson.reviewStatus, "published");
  assert.equal(peterson.verified, true);
  assert.equal(peterson.outcome, "serious_injury");
  assert.equal(peterson.victimName, "Judah Peterson");
  assert.equal(peterson.crashType, "left-cross");
  assert.equal(peterson.city, "Goshen");
  assert.equal(peterson.stateCode, "IN");
  assert.equal(peterson.occurredOn, "2026-11-17");
  assert.equal(peterson.roadwayType, "Lakeview Drive");
  assert.match(peterson.summary, /Audrey Clark/);
  assert.match(peterson.context, /Oct\. 26/);
  assert.equal(peterson.latitude, 41.60338);
  assert.equal(peterson.longitude, -85.83454);
  assert.equal(peterson.sourceName, "The Goshen News");

  const farmington = byId.get("news-15fe431888e9a89b");
  assert.equal(farmington.reviewStatus, "published");
  assert.equal(farmington.verified, true);
  assert.equal(farmington.outcome, "serious_injury");
  assert.equal(farmington.severity, "low");
  assert.equal(farmington.victimName, null);
  assert.equal(farmington.victimAgeBand, "10\u201319");
  assert.equal(farmington.city, "Farmington");
  assert.equal(farmington.stateCode, "MI");
  assert.equal(farmington.occurredOn, "2026-11-17");
  assert.equal(farmington.roadwayType, "Orchard Lake Road");
  assert.match(farmington.summary, /minor injuries/);
  assert.match(farmington.summary, /15-year-old/);
  assert.match(farmington.context, /Daniel Grechin-Pirogov/);
  assert.equal(farmington.latitude, 42.46144);
  assert.equal(farmington.longitude, -83.35675);
  assert.equal(farmington.sourceName, "The Oakland Press");

  const pleasantville = byId.get("news-ec502096a10a8c4f");
  assert.equal(pleasantville.reviewStatus, "published");
  assert.equal(pleasantville.verified, true);
  assert.equal(pleasantville.outcome, "serious_injury");
  assert.equal(pleasantville.injured, 2);
  assert.equal(pleasantville.victimName, "Daniel Rodriguez Jr.");
  assert.equal(pleasantville.victimAgeBand, "10\u201319");
  assert.equal(pleasantville.crashType, "right-hook");
  assert.equal(pleasantville.city, "Pleasantville");
  assert.equal(pleasantville.stateCode, "NJ");
  assert.equal(pleasantville.region, "Northeast");
  assert.equal(pleasantville.occurredOn, "2026-11-16");
  assert.equal(pleasantville.roadwayType, "North New Road");
  assert.match(pleasantville.summary, /16-year-old/);
  assert.match(pleasantville.summary, /Maayana Kelly/);
  assert.equal(pleasantville.latitude, 39.40642);
  assert.equal(pleasantville.longitude, -74.5212);
  assert.equal(pleasantville.sourceName, "Breaking AC");

  const topeka = byId.get("news-300fde08f89b3e9c");
  assert.equal(topeka.reviewStatus, "published");
  assert.equal(topeka.verified, true);
  assert.equal(topeka.outcome, "serious_injury");
  assert.equal(topeka.severity, "low");
  assert.equal(topeka.victimName, null);
  assert.equal(topeka.vehicleType, "car");
  assert.equal(topeka.city, "Topeka");
  assert.equal(topeka.stateCode, "KS");
  assert.equal(topeka.occurredOn, "2026-11-16");
  assert.equal(topeka.roadwayType, "Southwest 29th Street");
  assert.match(topeka.summary, /minor injuries/);
  assert.match(topeka.summary, /Wanamaker/);
  assert.equal(topeka.latitude, 39.01458);
  assert.equal(topeka.longitude, -95.76237);
  assert.equal(topeka.sourceName, "WIBW");

  const woodland = byId.get("news-140737f3f06c032f");
  assert.equal(woodland.reviewStatus, "published");
  assert.equal(woodland.verified, true);
  assert.equal(woodland.outcome, "serious_injury");
  assert.equal(woodland.severity, "critical");
  assert.equal(woodland.crashType, "hit-and-run");
  assert.equal(woodland.driverStatus, "fled");
  assert.equal(woodland.vehicleType, "SUV");
  assert.equal(woodland.victimName, null);
  assert.equal(woodland.city, "Woodland Hills");
  assert.equal(woodland.stateCode, "CA");
  assert.equal(woodland.region, "West");
  assert.equal(woodland.occurredOn, "2026-11-03");
  assert.equal(woodland.roadwayType, "De Soto Avenue");
  assert.match(woodland.summary, /Ford Explorer/);
  assert.match(woodland.context, /Victory Boulevard/);
  assert.equal(woodland.latitude, 34.18835);
  assert.equal(woodland.longitude, -118.58845);
  assert.equal(woodland.sourceName, "KTLA");

  const longBeach = byId.get("news-5f1b2d18f84d38ce");
  assert.equal(longBeach.reviewStatus, "published");
  assert.equal(longBeach.verified, true);
  assert.equal(longBeach.outcome, "serious_injury");
  assert.equal(longBeach.severity, "moderate");
  assert.equal(longBeach.crashType, "hit-and-run");
  assert.equal(longBeach.driverStatus, "fled");
  assert.equal(longBeach.city, "Long Beach");
  assert.equal(longBeach.stateCode, "CA");
  assert.equal(longBeach.occurredOn, "2026-10-26");
  assert.equal(longBeach.roadwayType, "Pacific Coast Highway");
  assert.match(longBeach.summary, /moderate injuries/);
  assert.match(longBeach.summary, /1400 block/);
  assert.match(longBeach.context, /1400 East/);
  assert.equal(longBeach.latitude, 33.78979);
  assert.equal(longBeach.longitude, -118.17409);
  assert.equal(longBeach.sourceName, "CBS Los Angeles");

  const pickett = byId.get("news-68ac40aeb0ef5f9b");
  assert.equal(pickett.reviewStatus, "published");
  assert.equal(pickett.verified, true);
  assert.equal(pickett.outcome, "killed");
  assert.equal(pickett.severity, "critical");
  assert.equal(pickett.fatalities, 1);
  assert.equal(pickett.injured, 0);
  assert.equal(pickett.victimName, "Dallas Pickett");
  assert.equal(pickett.victimAgeBand, "70\u201379");
  assert.equal(pickett.crashType, "hit-and-run");
  assert.equal(pickett.driverStatus, "fled");
  assert.equal(pickett.vehicleType, "SUV");
  assert.equal(pickett.city, "Chicago");
  assert.equal(pickett.stateCode, "IL");
  assert.equal(pickett.locationName, "Kenwood, Chicago, Illinois");
  assert.equal(pickett.occurredOn, "2026-09-17");
  assert.equal(pickett.roadwayType, "South Lake Park Avenue");
  assert.match(pickett.summary, /Oct\. 5/);
  assert.match(pickett.summary, /Jeep/);
  assert.equal(pickett.latitude, 41.80405);
  assert.equal(pickett.longitude, -87.58854);
  assert.equal(pickett.sourceName, "Streetsblog Chicago");

  const alton = byId.get("news-9e81e78a839826ad");
  assert.equal(alton.reviewStatus, "pending");
  assert.equal(alton.verified, false);
  assert.equal(alton.outcome, "serious_injury");
  assert.equal(alton.severity, "critical");
  assert.equal(alton.victimName, null);
  assert.equal(alton.crashType, "hit-and-run");
  assert.equal(alton.driverStatus, "fled");
  assert.equal(alton.city, "Alton");
  assert.equal(alton.stateCode, "IL");
  assert.equal(alton.occurredOn, "2026-11-17");
  assert.match(alton.summary, /pushing a bicycle/);
  assert.match(alton.context, /not riding it/);
  assert.equal(alton.latitude, 38.8883);
  assert.equal(alton.longitude, -90.12934);
  assert.equal(alton.sourceName, "RiverBender");

  const tyler = byId.get("news-8303246637c6d3ed");
  assert.equal(tyler.reviewStatus, "pending");
  assert.equal(tyler.verified, false);
  assert.equal(tyler.outcome, "serious_injury");
  assert.equal(tyler.injured, 0);
  assert.equal(tyler.fatalities, 0);
  assert.equal(tyler.victimName, null);
  assert.equal(tyler.city, "Tyler");
  assert.equal(tyler.stateCode, "TX");
  assert.equal(tyler.occurredOn, "2026-11-17");
  assert.equal(tyler.datePrecision, "published");
  assert.match(tyler.summary, /no injuries were reported/i);
  assert.match(tyler.context, /injury was not established/i);
  assert.equal(tyler.latitude, 32.3032);
  assert.equal(tyler.longitude, -95.27889);
  assert.equal(tyler.sourceName, "KLTV");

  const published = [bay, pell, sycamore, peterson, farmington, pleasantville, topeka, woodland, longBeach, pickett];
  assert.equal(published.filter((row) => row.outcome === "killed").length, 2);
  assert.equal(published.filter((row) => row.outcome === "serious_injury").length, 8);
  assert.ok(published.every((row) => row.verified === true && row.reviewStatus === "published"));
  assert.ok(published.every((row) => row.ingestSource === "news" && row.datePrecision === "day"));
  assert.equal(alton.reviewStatus, "pending");
  assert.equal(tyler.reviewStatus, "pending");
  assert.equal(news.filter((row) => row.victimName === "Judah Peterson").length, 1);
  assert.equal(news.filter((row) => row.victimName === "Daniel Rodriguez Jr.").length, 1);
  assert.equal(news.filter((row) => row.victimName === "Dallas Pickett").length, 1);
  assert.equal(news.filter((row) => row.victimName === "Patrick Allen Turner").length, 1);
  assert.equal(news.filter((row) => row.city === "Holly Springs" && row.occurredOn === "2026-11-07").length, 1);
  assert.equal(news.filter((row) => row.city === "Haddam").length, 0);
  assert.equal(news.filter((row) => row.city === "Pell City" && row.occurredOn === "2026-11-18").length, 1);
  assert.equal(news.filter((row) => row.city === "Panama City Beach" && row.occurredOn === "2026-11-18").length, 1);
  assert.equal(news.filter((row) => row.city === "East Falls Church" && row.occurredOn === "2026-11-16").length, 1);

  const ids = new Set(news.map((row) => row.id));
  assert.equal(ids.size, news.length);
  const prepared = prepareImports(root);
  for (const row of [...published, alton, tyler]) {
    assert.ok(
      prepared.news.some((item) => item.id === row.id),
      row.id,
    );
  }
});

test("Nov 20 2026 desk sweep publishes confirmed crashes and skips the non-cyclist leads", () => {
  const news = JSON.parse(readFileSync(join(root, "data/crash-imports/news.json"), "utf8"));
  const byId = new Map(news.map((row) => [row.id, row]));

  const covington = byId.get("news-0783b439e7501464");
  assert.equal(covington.reviewStatus, "published");
  assert.equal(covington.verified, true);
  assert.equal(covington.ingestSource, "news");
  assert.equal(covington.outcome, "killed");
  assert.equal(covington.severity, "critical");
  assert.equal(covington.fatalities, 1);
  assert.equal(covington.injured, 0);
  assert.equal(covington.victimName, null);
  assert.equal(covington.victimAgeBand, "40\u201349");
  assert.equal(covington.crashType, "hit-from-behind");
  assert.equal(covington.vehicleType, "SUV");
  assert.equal(covington.driverStatus, "at_scene");
  assert.equal(covington.helmet, "no");
  assert.equal(covington.city, "Covington");
  assert.equal(covington.stateCode, "LA");
  assert.equal(covington.region, "South");
  assert.equal(covington.occurredOn, "2026-11-18");
  assert.equal(covington.datePrecision, "day");
  assert.equal(covington.lighting, "dark");
  assert.equal(covington.roadwayType, "Louisiana Highway 1081");
  assert.match(covington.summary, /43-year-old/);
  assert.match(covington.summary, /Slidell/);
  assert.match(covington.summary, /Highway 437/);
  assert.match(covington.summary, /not released/);
  assert.match(covington.context, /not a surveyed crash coordinate/);
  assert.equal(covington.latitude, 30.517);
  assert.equal(covington.longitude, -90.07478);
  assert.equal(covington.locationPrecision, "town");
  assert.equal(covington.sourceName, "Louisiana State Police");
  assert.ok(news.some((row) => row.id === covington.id));
  assert.equal(
    googleMapsSearchUrl({
      latitude: covington.latitude,
      longitude: covington.longitude,
      locationName: covington.locationName,
      city: covington.city,
      state: covington.state,
    }),
    "https://www.google.com/maps/search/?api=1&query=30.517,-90.07478",
  );

  const desert = byId.get("news-222e875f65113120");
  assert.equal(desert.reviewStatus, "published");
  assert.equal(desert.verified, true);
  assert.equal(desert.outcome, "serious_injury");
  assert.equal(desert.severity, "high");
  assert.equal(desert.fatalities, 0);
  assert.equal(desert.injured, 1);
  assert.equal(desert.victimName, null);
  assert.equal(desert.driverStatus, "unknown");
  assert.equal(desert.city, "Desert Hot Springs");
  assert.equal(desert.stateCode, "CA");
  assert.equal(desert.region, "West");
  assert.equal(desert.occurredOn, "2026-11-19");
  assert.equal(desert.roadwayType, "Dillon Road");
  assert.match(desert.summary, /1:20 p\.m\./);
  assert.match(desert.summary, /70040 block/);
  assert.match(desert.summary, /one hand/);
  assert.match(desert.context, /pedestrian/);
  assert.equal(desert.latitude, 33.92532);
  assert.equal(desert.longitude, -116.44002);
  assert.equal(desert.sourceName, "KESQ");

  const officer = byId.get("news-f7c756424216c31b");
  assert.equal(officer.reviewStatus, "published");
  assert.equal(officer.verified, true);
  assert.equal(officer.outcome, "serious_injury");
  assert.equal(officer.severity, "low");
  assert.equal(officer.injured, 1);
  assert.equal(officer.victimName, null);
  assert.equal(officer.vehicleType, "car");
  assert.equal(officer.city, "San Antonio");
  assert.equal(officer.stateCode, "TX");
  assert.equal(officer.region, "South");
  assert.equal(officer.occurredOn, "2026-11-19");
  assert.equal(officer.latitude, null);
  assert.equal(officer.longitude, null);
  assert.match(officer.summary, /bruising/);
  assert.match(officer.summary, /bicycle officer/);
  assert.match(officer.context, /no pin/i);
  assert.equal(officer.sourceName, "News 4 San Antonio");

  const frederick = byId.get("news-2bf3fa7917324fe1");
  assert.equal(frederick.reviewStatus, "published");
  assert.equal(frederick.verified, true);
  assert.equal(frederick.outcome, "serious_injury");
  assert.equal(frederick.severity, "moderate");
  assert.equal(frederick.victimName, "Bryan Russell Frederick");
  assert.equal(frederick.victimAgeBand, "70\u201379");
  assert.equal(frederick.vehicleType, "SUV");
  assert.equal(frederick.city, "Milaca");
  assert.equal(frederick.stateCode, "MN");
  assert.equal(frederick.region, "Midwest");
  assert.equal(frederick.occurredOn, "2026-11-18");
  assert.equal(frederick.roadwayType, "Highway 23");
  assert.match(frederick.summary, /Lisa Sue Hill/);
  assert.match(frederick.summary, /non-life-threatening/);
  assert.match(frederick.summary, /125th Avenue/);
  assert.equal(frederick.latitude, 45.74643);
  assert.equal(frederick.longitude, -93.66776);
  assert.equal(frederick.sourceName, "Brainerd Dispatch");

  const cane = byId.get("news-3cea0a7102cd27b5");
  assert.equal(cane.reviewStatus, "published");
  assert.equal(cane.verified, true);
  assert.equal(cane.outcome, "killed");
  assert.equal(cane.severity, "critical");
  assert.equal(cane.fatalities, 1);
  assert.equal(cane.injured, 0);
  assert.equal(cane.victimName, "Silas Kakuk");
  assert.equal(cane.victimAgeBand, "0\u20139");
  assert.equal(cane.vehicleType, "SUV");
  assert.equal(cane.city, "Cane Bay");
  assert.equal(cane.stateCode, "SC");
  assert.equal(cane.region, "South");
  assert.equal(cane.locationName, "Cane Bay, Berkeley County, South Carolina");
  assert.equal(cane.occurredOn, "2026-11-10");
  assert.equal(cane.roadwayType, "Cane Bay Boulevard");
  assert.match(cane.title, /Silas Kakuk killed on Cane Bay Boulevard in Summerville/);
  assert.match(cane.summary, /1655 Cane Bay/);
  assert.match(cane.summary, /Nov\. 22, 2026/);
  assert.match(cane.summary, /Subaru SUV/);
  assert.match(cane.summary, /Marsh Island Way/);
  assert.match(cane.context, /Nov\. 22, 2026/);
  assert.match(cane.context, /OpenStreetMap point for the Cane Bay Family YMCA at 1655 Cane Bay Boulevard/);
  assert.equal(cane.latitude, 33.12424);
  assert.equal(cane.longitude, -80.10323);
  assert.equal(cane.sourceName, "WCIV");

  const published = [covington, desert, officer, frederick, cane];
  assert.equal(published.filter((row) => row.outcome === "killed").length, 2);
  assert.equal(published.filter((row) => row.outcome === "serious_injury").length, 3);
  assert.ok(published.every((row) => row.verified === true && row.reviewStatus === "published"));
  assert.ok(published.every((row) => row.ingestSource === "news" && row.datePrecision === "day"));
  assert.equal(news.filter((row) => row.victimName === "Bryan Russell Frederick").length, 1);
  assert.equal(news.filter((row) => row.victimName === "Silas Kakuk").length, 1);
  assert.equal(news.filter((row) => row.victimName === "Damon Penny" || row.victimName === "Damon Anthony Penny").length, 0);
  assert.equal(news.filter((row) => row.city === "Point Pleasant" || row.city === "Brick").length, 0);
  assert.equal(news.filter((row) => row.city === "Covington" && row.occurredOn === "2026-11-18").length, 1);
  assert.equal(news.filter((row) => row.city === "Milaca" && row.occurredOn === "2026-11-18").length, 1);
  assert.equal(news.filter((row) => row.city === "Cane Bay" && row.occurredOn === "2026-11-10").length, 1);
  assert.equal(news.filter((row) => row.city === "Desert Hot Springs" && row.occurredOn === "2026-11-19").length, 1);
  assert.equal(news.filter((row) => row.city === "San Antonio" && row.occurredOn === "2026-11-19").length, 1);
  assert.equal(news.filter((row) => row.city === "Escondido" && row.occurredOn === "2026-10-02").length, 1);
  assert.equal(news.filter((row) => row.city === "Escondido").length, 1);
  assert.equal(news.filter((row) => row.city === "West Palm Beach" && row.occurredOn === "2026-11-11").length, 1);
  assert.equal(news.filter((row) => row.city === "West Palm Beach").length, 2);
  assert.equal(news.filter((row) => row.victimName === "Shawn Mitchell Bagley").length, 1);
  assert.equal(news.filter((row) => row.victimName === "Patrick Allen Turner").length, 1);
  assert.equal(news.filter((row) => row.city === "Holly Springs" && row.occurredOn === "2026-11-07").length, 1);
  assert.equal(news.filter((row) => row.city === "Kasota Township" && row.occurredOn === "2026-11-15").length, 1);

  const ids = new Set(news.map((row) => row.id));
  assert.equal(ids.size, news.length);
  const prepared = prepareImports(root);
  for (const row of published) {
    assert.ok(
      prepared.news.some((item) => item.id === row.id),
      row.id,
    );
  }
});

test("Nov 21 2026 desk sweep publishes confirmed crashes and queues the unverified ones", () => {
  const news = JSON.parse(readFileSync(join(root, "data/crash-imports/news.json"), "utf8"));
  const byId = new Map(news.map((row) => [row.id, row]));

  const philadelphia = byId.get("news-508666b20ac0eac4");
  assert.equal(philadelphia.reviewStatus, "published");
  assert.equal(philadelphia.verified, true);
  assert.equal(philadelphia.outcome, "killed");
  assert.equal(philadelphia.severity, "critical");
  assert.equal(philadelphia.fatalities, 1);
  assert.equal(philadelphia.injured, 0);
  assert.equal(philadelphia.victimName, null);
  assert.equal(philadelphia.victimAgeBand, "20\u201329");
  assert.equal(philadelphia.city, "Philadelphia");
  assert.equal(philadelphia.stateCode, "PA");
  assert.equal(philadelphia.region, "Northeast");
  assert.equal(philadelphia.occurredOn, "2026-11-20");
  assert.equal(philadelphia.datePrecision, "day");
  assert.equal(philadelphia.roadwayType, "West Passyunk Avenue");
  assert.equal(philadelphia.vehicleType, "car");
  assert.equal(philadelphia.driverStatus, "at_scene");
  assert.equal(philadelphia.lighting, "dark");
  assert.match(philadelphia.summary, /28-year-old/);
  assert.match(philadelphia.summary, /6:13 a\.m\./);
  assert.match(philadelphia.summary, /not released/);
  assert.match(philadelphia.context, /6:49 p\.m\./);
  assert.match(philadelphia.context, /6100 block/);
  assert.equal(philadelphia.latitude, 39.92086);
  assert.equal(philadelphia.longitude, -75.19559);
  assert.equal(philadelphia.sourceName, "NBC10 Philadelphia");
  assert.ok(news[5].occurredOn >= philadelphia.occurredOn);

  const bangor = byId.get("news-14d9ab14d137229a");
  assert.equal(bangor.reviewStatus, "published");
  assert.equal(bangor.verified, true);
  assert.equal(bangor.outcome, "serious_injury");
  assert.equal(bangor.severity, "critical");
  assert.equal(bangor.injured, 1);
  assert.equal(bangor.fatalities, 0);
  assert.equal(bangor.victimName, null);
  assert.equal(bangor.city, "Bangor");
  assert.equal(bangor.stateCode, "ME");
  assert.equal(bangor.occurredOn, "2026-11-20");
  assert.equal(bangor.roadwayType, "Broadway");
  assert.equal(bangor.lighting, "dark");
  assert.match(bangor.summary, /life-threatening/);
  assert.match(bangor.summary, /School Street/);
  assert.match(bangor.summary, /Katy England/);
  assert.equal(bangor.latitude, 44.8246);
  assert.equal(bangor.longitude, -68.78042);
  assert.equal(bangor.sourceName, "Bangor Daily News");

  const selden = byId.get("news-8446c26c94f9adb7");
  assert.equal(selden.reviewStatus, "pending");
  assert.equal(selden.verified, false);
  assert.equal(selden.outcome, "serious_injury");
  assert.equal(selden.city, "Selden");
  assert.equal(selden.stateCode, "NY");
  assert.equal(selden.occurredOn, "2026-11-20");
  assert.equal(selden.crashType, "intersection");
  assert.match(selden.summary, /3:20 p\.m\./);
  assert.match(selden.summary, /Route 25/);
  assert.match(selden.context, /injury is not stated/i);
  assert.match(selden.context, /10:20 p\.m\./);
  assert.equal(selden.latitude, 40.86545);
  assert.equal(selden.longitude, -73.04125);
  assert.equal(selden.sourceName, "Patch");

  const arkadelphia = byId.get("news-e812618b175166e3");
  assert.equal(arkadelphia.reviewStatus, "pending");
  assert.equal(arkadelphia.verified, false);
  assert.equal(arkadelphia.outcome, "serious_injury");
  assert.equal(arkadelphia.city, "Arkadelphia");
  assert.equal(arkadelphia.stateCode, "AR");
  assert.equal(arkadelphia.region, "South");
  assert.equal(arkadelphia.occurredOn, "2026-11-20");
  assert.match(arkadelphia.summary, /pedestrian/);
  assert.match(arkadelphia.summary, /Feaster Trail/);
  assert.match(arkadelphia.context, /no report confirmed the person was riding a bicycle/i);
  assert.equal(arkadelphia.latitude, 34.12775);
  assert.equal(arkadelphia.longitude, -93.08019);
  assert.equal(arkadelphia.sourceName, "CrimeRadar");

  const gorsuch = byId.get("news-d480a5acf19714ce");
  assert.equal(gorsuch.reviewStatus, "published");
  assert.equal(gorsuch.verified, true);
  assert.equal(gorsuch.outcome, "killed");
  assert.equal(gorsuch.fatalities, 1);
  assert.equal(gorsuch.victimName, "Christopher Gorsuch");
  assert.equal(gorsuch.victimAgeBand, "40\u201349");
  assert.equal(gorsuch.city, "London");
  assert.equal(gorsuch.stateCode, "KY");
  assert.equal(gorsuch.region, "South");
  assert.equal(gorsuch.occurredOn, "2026-11-19");
  assert.equal(gorsuch.vehicleType, "car");
  assert.equal(gorsuch.roadwayType, "Maple Grove Road");
  assert.match(gorsuch.summary, /Edith Rich/);
  assert.match(gorsuch.summary, /Pontiac Grand Am/);
  assert.match(gorsuch.summary, /10:40 p\.m\./);
  assert.match(gorsuch.context, /WKYT said Sunday/);
  assert.equal(gorsuch.latitude, 37.06443);
  assert.equal(gorsuch.longitude, -84.11648);
  assert.equal(gorsuch.sourceName, "WYMT");

  const badertscher = byId.get("news-b7672188326140d5");
  assert.equal(badertscher.reviewStatus, "published");
  assert.equal(badertscher.verified, true);
  assert.equal(badertscher.outcome, "killed");
  assert.equal(badertscher.fatalities, 1);
  assert.equal(badertscher.injured, 0);
  assert.equal(badertscher.victimName, "Joseph Robert Badertscher");
  assert.equal(badertscher.victimAgeBand, "60\u201369");
  assert.equal(badertscher.city, "Costa Mesa");
  assert.equal(badertscher.stateCode, "CA");
  assert.equal(badertscher.region, "West");
  assert.equal(badertscher.occurredOn, "2026-11-19");
  assert.equal(badertscher.crashType, "intersection");
  assert.equal(badertscher.lighting, "dark");
  assert.match(badertscher.summary, /e-bike/);
  assert.match(badertscher.summary, /red light/);
  assert.match(badertscher.summary, /Huntington Beach/);
  assert.equal(badertscher.latitude, 33.67253);
  assert.equal(badertscher.longitude, -117.93546);
  assert.equal(badertscher.sourceName, "Los Angeles Times");

  const amherst = byId.get("news-73bb28604b900c35");
  assert.equal(amherst.reviewStatus, "published");
  assert.equal(amherst.verified, true);
  assert.equal(amherst.outcome, "serious_injury");
  assert.equal(amherst.severity, "high");
  assert.equal(amherst.injured, 1);
  assert.equal(amherst.victimName, null);
  assert.equal(amherst.victimAgeBand, "70\u201379");
  assert.equal(amherst.city, "Amherst");
  assert.equal(amherst.stateCode, "NY");
  assert.equal(amherst.occurredOn, "2026-11-19");
  assert.equal(amherst.vehicleType, "car");
  assert.equal(amherst.roadwayType, "Wehrle Drive");
  assert.match(amherst.summary, /Toyota Camry/);
  assert.match(amherst.summary, /76-year-old/);
  assert.match(amherst.summary, /chest and head/);
  assert.equal(amherst.latitude, 42.94963);
  assert.equal(amherst.longitude, -78.7817);
  assert.equal(amherst.sourceName, "WGRZ");

  const andover = byId.get("news-b04d0f84a893408b");
  assert.equal(andover.reviewStatus, "published");
  assert.equal(andover.verified, true);
  assert.equal(andover.outcome, "serious_injury");
  assert.equal(andover.severity, "moderate");
  assert.equal(andover.injured, 1);
  assert.equal(andover.victimName, null);
  assert.equal(andover.city, "Andover");
  assert.equal(andover.stateCode, "MA");
  assert.equal(andover.occurredOn, "2026-11-19");
  assert.equal(andover.vehicleType, "SUV");
  assert.equal(andover.crashType, "intersection");
  assert.match(andover.summary, /Clark and Dascomb/);
  assert.match(andover.summary, /Lawrence General/);
  assert.match(andover.context, /extent of the bicyclist's injuries was not established/i);
  assert.equal(andover.latitude, 42.63288);
  assert.equal(andover.longitude, -71.16815);
  assert.equal(andover.sourceName, "Andover News");

  const vanderpool = byId.get("news-c7ce6ca44a545299");
  assert.equal(vanderpool.reviewStatus, "published");
  assert.equal(vanderpool.verified, true);
  assert.equal(vanderpool.outcome, "killed");
  assert.equal(vanderpool.fatalities, 1);
  assert.equal(vanderpool.victimName, "Nicholas Vanderpool");
  assert.equal(vanderpool.victimAgeBand, "40\u201349");
  assert.equal(vanderpool.city, "San Jose");
  assert.equal(vanderpool.stateCode, "CA");
  assert.equal(vanderpool.region, "West");
  assert.equal(vanderpool.occurredOn, "2026-11-14");
  assert.equal(vanderpool.roadwayType, "San Felipe Road");
  assert.equal(vanderpool.vehicleType, "car");
  assert.equal(vanderpool.driverStatus, "at_scene");
  assert.match(vanderpool.summary, /Toyota Camry/);
  assert.match(vanderpool.summary, /Mousa Court/);
  assert.match(vanderpool.context, /East Bay Times page was not opened/);
  assert.equal(vanderpool.latitude, 37.30438);
  assert.equal(vanderpool.longitude, -121.77634);
  assert.equal(vanderpool.sourceName, "Hoodline");

  const publishedRows = [philadelphia, bangor, gorsuch, badertscher, amherst, andover, vanderpool];
  assert.equal(publishedRows.filter((row) => row.outcome === "killed").length, 4);
  assert.equal(publishedRows.filter((row) => row.outcome === "serious_injury").length, 3);
  assert.ok(publishedRows.every((row) => row.verified === true && row.reviewStatus === "published"));
  assert.ok(publishedRows.every((row) => row.ingestSource === "news" && row.datePrecision === "day"));
  assert.equal(selden.reviewStatus, "pending");
  assert.equal(arkadelphia.reviewStatus, "pending");
  assert.equal(news.filter((row) => row.victimName === "Christopher Gorsuch").length, 1);
  assert.equal(news.filter((row) => row.victimName === "Joseph Robert Badertscher").length, 1);
  assert.equal(news.filter((row) => row.victimName === "Nicholas Vanderpool").length, 1);
  assert.equal(news.filter((row) => row.city === "Philadelphia" && row.occurredOn === "2026-11-20").length, 1);
  assert.equal(news.filter((row) => row.city === "Philadelphia" && row.occurredOn === "2026-11-13").length, 1);
  assert.equal(news.filter((row) => row.city === "Long Beach" && row.occurredOn === "2026-10-26").length, 1);
  assert.equal(news.filter((row) => row.city === "Long Beach" && row.occurredOn.startsWith("2026-11")).length, 0);
  assert.equal(news.filter((row) => row.city === "Damariscotta" && row.occurredOn === "2026-11-04").length, 1);
  assert.equal(news.filter((row) => row.city === "Bremen").length, 0);
  assert.equal(news.filter((row) => row.city === "San Jose" && row.occurredOn === "2026-11-14").length, 1);

  const ids = new Set(news.map((row) => row.id));
  assert.equal(ids.size, news.length);
  const prepared = prepareImports(root);
  for (const row of [...publishedRows, selden, arkadelphia]) {
    assert.ok(
      prepared.news.some((item) => item.id === row.id),
      row.id,
    );
  }
});

test("Nov 22 2026 desk sweep publishes confirmed crashes and queues the unverified ones", () => {
  const news = JSON.parse(readFileSync(join(root, "data/crash-imports/news.json"), "utf8"));
  const byId = new Map(news.map((row) => [row.id, row]));

  const westchester = byId.get("news-58a1fec020cdce9a");
  assert.equal(westchester.reviewStatus, "published");
  assert.equal(westchester.verified, true);
  assert.equal(westchester.outcome, "killed");
  assert.equal(westchester.severity, "critical");
  assert.equal(westchester.fatalities, 1);
  assert.equal(westchester.injured, 0);
  assert.equal(westchester.victimName, "Ralph Flores");
  assert.equal(westchester.victimAgeBand, "70\u201379");
  assert.equal(westchester.city, "Westchester");
  assert.equal(westchester.stateCode, "CA");
  assert.equal(westchester.region, "West");
  assert.equal(westchester.occurredOn, "2026-11-20");
  assert.equal(westchester.datePrecision, "day");
  assert.equal(westchester.roadwayType, "South Pershing Drive");
  assert.equal(westchester.vehicleType, null);
  assert.equal(westchester.lighting, "daylight");
  assert.match(westchester.summary, /3:17 p\.m\./);
  assert.match(westchester.summary, /10400 block/);
  assert.match(westchester.summary, /Ralph Flores/);
  assert.match(westchester.context, /3:15 p\.m\./);
  assert.equal(westchester.latitude, 33.94182);
  assert.equal(westchester.longitude, -118.4264);
  assert.equal(westchester.sourceName, "Los Angeles Fire Department");
  assert.ok(news[5].occurredOn >= westchester.occurredOn);

  const thomas = byId.get("news-9594486ac54e4b77");
  assert.equal(thomas.reviewStatus, "published");
  assert.equal(thomas.verified, true);
  assert.equal(thomas.outcome, "killed");
  assert.equal(thomas.severity, "critical");
  assert.equal(thomas.fatalities, 1);
  assert.equal(thomas.injured, 0);
  assert.equal(thomas.victimName, "Taryn Thomas");
  assert.equal(thomas.victimAgeBand, "10\u201319");
  assert.equal(thomas.city, "Wyoming");
  assert.equal(thomas.stateCode, "MI");
  assert.equal(thomas.region, "Midwest");
  assert.equal(thomas.occurredOn, "2026-11-20");
  assert.equal(thomas.crashType, "right-hook");
  assert.equal(thomas.vehicleType, "bus");
  assert.equal(thomas.roadwayType, "36th Street");
  assert.match(thomas.summary, /e-bike|electric bicycle/);
  assert.match(thomas.summary, /Godwin Heights/);
  assert.match(thomas.summary, /2:45 p\.m\./);
  assert.match(thomas.context, /did not release her name/);
  assert.equal(thomas.latitude, 42.89867);
  assert.equal(thomas.longitude, -85.67025);
  assert.equal(thomas.sourceName, "WZZM");

  const harrisburg = byId.get("news-ac915ddd9a92b9ab");
  assert.equal(harrisburg.reviewStatus, "published");
  assert.equal(harrisburg.verified, true);
  assert.equal(harrisburg.outcome, "killed");
  assert.equal(harrisburg.severity, "critical");
  assert.equal(harrisburg.injured, 0);
  assert.equal(harrisburg.fatalities, 1);
  assert.equal(harrisburg.victimName, "Mike Fleming");
  assert.equal(harrisburg.victimAgeBand, "60\u201369");
  assert.equal(harrisburg.city, "Harrisburg");
  assert.equal(harrisburg.stateCode, "PA");
  assert.equal(harrisburg.region, "Northeast");
  assert.equal(harrisburg.occurredOn, "2026-11-20");
  assert.equal(harrisburg.vehicleType, "car");
  assert.equal(harrisburg.roadwayType, "Maclay Street");
  assert.match(harrisburg.summary, /Mike Fleming/);
  assert.match(harrisburg.summary, /63/);
  assert.match(harrisburg.summary, /1:20 p\.m\./);
  assert.match(harrisburg.summary, /changed lanes/);
  assert.match(harrisburg.context, /pedestrian/);
  assert.match(harrisburg.context, /pennlive\.com\/news\/2026\/11\/dauphin-county-man-went-for-a-short-bike-ride/);
  assert.equal(harrisburg.latitude, 40.28114);
  assert.equal(harrisburg.longitude, -76.88825);
  assert.equal(harrisburg.sourceName, "WGAL");

  const providence = byId.get("news-ccef856e1f6d4e5a");
  assert.equal(providence.reviewStatus, "published");
  assert.equal(providence.verified, true);
  assert.equal(providence.outcome, "serious_injury");
  assert.equal(providence.severity, "high");
  assert.equal(providence.injured, 1);
  assert.equal(providence.victimName, null);
  assert.equal(providence.victimAgeBand, "10\u201319");
  assert.equal(providence.city, "Providence");
  assert.equal(providence.stateCode, "RI");
  assert.equal(providence.region, "Northeast");
  assert.equal(providence.occurredOn, "2026-11-20");
  assert.equal(providence.crashType, "intersection");
  assert.equal(providence.vehicleType, "minivan");
  assert.equal(providence.driverStatus, "charged");
  assert.match(providence.summary, /15-year-old/);
  assert.match(providence.summary, /Yesenia Morales/);
  assert.match(providence.summary, /femur/);
  assert.match(providence.summary, /8:15 a\.m\./);
  assert.equal(providence.latitude, 41.80984);
  assert.equal(providence.longitude, -71.43832);
  assert.equal(providence.sourceName, "WJAR");

  const homewood = byId.get("news-bf58e0d1bde78026");
  assert.equal(homewood.reviewStatus, "published");
  assert.equal(homewood.verified, true);
  assert.equal(homewood.outcome, "serious_injury");
  assert.equal(homewood.severity, "moderate");
  assert.equal(homewood.injured, 1);
  assert.equal(homewood.victimName, null);
  assert.equal(homewood.victimAgeBand, "10\u201319");
  assert.equal(homewood.city, "Homewood");
  assert.equal(homewood.stateCode, "AL");
  assert.equal(homewood.region, "South");
  assert.equal(homewood.occurredOn, "2026-11-20");
  assert.equal(homewood.vehicleType, "car");
  assert.equal(homewood.roadwayType, "Parkridge Drive");
  assert.match(homewood.summary, /10-year-old/);
  assert.match(homewood.summary, /life-threatening/);
  assert.match(homewood.context, /Patriot Park/);
  assert.equal(homewood.latitude, 33.47695);
  assert.equal(homewood.longitude, -86.79653);
  assert.equal(homewood.sourceName, "WBRC");

  const washington = byId.get("news-8436ed45dc7fe522");
  assert.equal(washington.reviewStatus, "pending");
  assert.equal(washington.verified, false);
  assert.equal(washington.outcome, "serious_injury");
  assert.equal(washington.severity, "critical");
  assert.equal(washington.city, "Washington");
  assert.equal(washington.stateCode, "DC");
  assert.equal(washington.region, "South");
  assert.equal(washington.occurredOn, "2026-11-20");
  assert.equal(washington.vehicleType, null);
  assert.match(washington.summary, /Wisconsin Avenue/);
  assert.match(washington.summary, /Quebec Street/);
  assert.match(washington.context, /no report confirmed that a motor vehicle was involved/i);
  assert.equal(washington.latitude, 38.93814);
  assert.equal(washington.longitude, -77.07426);
  assert.equal(washington.sourceName, "FOX 5 DC");

  const rockwood = byId.get("news-f107c1fe3926837e");
  assert.equal(rockwood.reviewStatus, "pending");
  assert.equal(rockwood.verified, false);
  assert.equal(rockwood.outcome, "serious_injury");
  assert.equal(rockwood.city, "Rockwood");
  assert.equal(rockwood.stateCode, "TN");
  assert.equal(rockwood.region, "South");
  assert.equal(rockwood.occurredOn, "2026-11-19");
  assert.equal(rockwood.victimAgeBand, "20\u201329");
  assert.match(rockwood.summary, /26-year-old/);
  assert.match(rockwood.summary, /Smokin Joe/);
  assert.match(rockwood.context, /injury is not stated/i);
  assert.match(rockwood.context, /O'Reilly/);
  assert.equal(rockwood.latitude, 35.87348);
  assert.equal(rockwood.longitude, -84.67697);
  assert.equal(rockwood.sourceName, "3B Media");

  const roseville = byId.get("news-efbf72d8cc1912b5");
  assert.equal(roseville.reviewStatus, "pending");
  assert.equal(roseville.verified, false);
  assert.equal(roseville.outcome, "serious_injury");
  assert.equal(roseville.city, "Roseville");
  assert.equal(roseville.stateCode, "CA");
  assert.equal(roseville.occurredOn, "2026-11-21");
  assert.equal(roseville.datePrecision, "day");
  assert.equal(roseville.latitude, null);
  assert.equal(roseville.longitude, null);
  assert.equal(roseville.victimAgeBand, "30\u201339");
  assert.match(roseville.summary, /30-year-old/);
  assert.match(roseville.context, /no motor vehicle is described/i);
  assert.equal(roseville.sourceName, "ABC10");

  const fallsChurch = byId.get("news-e38d3d84143dcb10");
  assert.equal(fallsChurch.victimName, "Nicholas Filbert");
  assert.equal(fallsChurch.victimAgeBand, "30\u201339");
  assert.equal(fallsChurch.reviewStatus, "published");
  assert.equal(fallsChurch.outcome, "killed");
  assert.equal(fallsChurch.occurredOn, "2026-11-16");
  assert.match(fallsChurch.summary, /Nicholas Filbert/);
  assert.match(fallsChurch.context, /Nov\. 20, 2026/);

  const publishedRows = [westchester, thomas, harrisburg, providence, homewood];
  assert.equal(publishedRows.filter((row) => row.outcome === "killed").length, 3);
  assert.equal(publishedRows.filter((row) => row.outcome === "serious_injury").length, 2);
  assert.ok(publishedRows.every((row) => row.verified === true && row.reviewStatus === "published"));
  assert.ok(publishedRows.every((row) => row.ingestSource === "news" && row.datePrecision === "day"));
  assert.equal(washington.reviewStatus, "pending");
  assert.equal(rockwood.reviewStatus, "pending");
  assert.equal(roseville.reviewStatus, "pending");
  assert.equal(news.filter((row) => row.victimName === "Taryn Thomas").length, 1);
  assert.equal(news.filter((row) => row.victimName === "Nicholas Filbert").length, 1);
  assert.equal(news.filter((row) => row.victimName === "Mike Fleming").length, 1);
  assert.equal(news.filter((row) => row.city === "Westchester" && row.occurredOn === "2026-11-20").length, 1);
  assert.equal(news.filter((row) => row.city === "Wyoming" && row.occurredOn === "2026-11-20").length, 1);
  assert.equal(news.filter((row) => row.city === "Harrisburg" && row.occurredOn === "2026-11-20").length, 1);
  assert.equal(news.filter((row) => row.city === "Providence" && row.occurredOn === "2026-11-20").length, 1);
  assert.equal(news.filter((row) => row.city === "Homewood").length, 1);
  assert.equal(news.filter((row) => row.city === "Rockwood").length, 1);
  assert.equal(news.filter((row) => row.city === "Roseville").length, 1);
  assert.equal(news.filter((row) => row.city === "Covington" && row.occurredOn === "2026-11-18").length, 1);
  assert.equal(news.filter((row) => row.city === "Panama City Beach" && row.occurredOn === "2026-11-18").length, 1);
  assert.equal(news.filter((row) => row.city === "East Falls Church" && row.occurredOn === "2026-11-16").length, 1);
  assert.equal(news.filter((row) => row.city === "Leesburg" && row.occurredOn === "2026-11-10").length, 1);
  assert.equal(news.filter((row) => row.city === "Leesburg" && row.victimName === "Nicholas Filbert").length, 0);
  assert.equal(news.filter((row) => row.city === "Laguna Beach").length, 0);

  const ids = new Set(news.map((row) => row.id));
  assert.equal(ids.size, news.length);
  const prepared = prepareImports(root);
  for (const row of [...publishedRows, washington, rockwood, roseville, fallsChurch]) {
    assert.ok(
      prepared.news.some((item) => item.id === row.id),
      row.id,
    );
  }
});

test("Nov 23 2026 desk sweep publishes confirmed crashes and queues the incomplete ones", () => {
  const news = JSON.parse(readFileSync(join(root, "data/crash-imports/news.json"), "utf8"));
  const byId = new Map(news.map((row) => [row.id, row]));

  const bentonville = byId.get("news-0d7cb586307812d9");
  assert.equal(bentonville.reviewStatus, "published");
  assert.equal(bentonville.verified, true);
  assert.equal(bentonville.outcome, "killed");
  assert.equal(bentonville.severity, "critical");
  assert.equal(bentonville.fatalities, 1);
  assert.equal(bentonville.injured, 0);
  assert.equal(bentonville.victimName, "Jacob Staley");
  assert.equal(bentonville.victimAgeBand, "30\u201339");
  assert.equal(bentonville.city, "Bentonville");
  assert.equal(bentonville.stateCode, "AR");
  assert.equal(bentonville.region, "South");
  assert.equal(bentonville.occurredOn, "2026-11-21");
  assert.equal(bentonville.datePrecision, "day");
  assert.equal(bentonville.crashType, "intersection");
  assert.equal(bentonville.vehicleType, "car");
  assert.equal(bentonville.roadwayType, "Southwest 14th Street");
  assert.equal(bentonville.lighting, "daylight");
  assert.match(bentonville.summary, /e-bike/);
  assert.match(bentonville.summary, /3:40 p\.m\./);
  assert.match(bentonville.summary, /Ashokkmunar/);
  assert.match(bentonville.context, /pedestrian/);
  assert.equal(bentonville.latitude, 36.35764);
  assert.equal(bentonville.longitude, -94.24347);
  assert.equal(bentonville.sourceName, "Northwest Arkansas Democrat-Gazette");
  assert.ok(news[5].occurredOn >= bentonville.occurredOn);

  const levittown = byId.get("news-f53c495b37a2dc97");
  assert.equal(levittown.reviewStatus, "published");
  assert.equal(levittown.verified, true);
  assert.equal(levittown.outcome, "serious_injury");
  assert.equal(levittown.severity, "critical");
  assert.equal(levittown.fatalities, 0);
  assert.equal(levittown.injured, 1);
  assert.equal(levittown.victimName, null);
  assert.equal(levittown.victimAgeBand, "10\u201319");
  assert.equal(levittown.city, "Levittown");
  assert.equal(levittown.stateCode, "NY");
  assert.equal(levittown.region, "Northeast");
  assert.equal(levittown.occurredOn, "2026-11-22");
  assert.equal(levittown.crashType, "intersection");
  assert.equal(levittown.vehicleType, "car");
  assert.equal(levittown.driverStatus, "at_scene");
  assert.equal(levittown.roadwayType, "Hempstead Turnpike");
  assert.equal(levittown.lighting, "daylight");
  assert.match(levittown.summary, /13-year-old/);
  assert.match(levittown.summary, /12:50 p\.m\./);
  assert.match(levittown.summary, /not released/);
  assert.match(levittown.context, /12:51 p\.m\./);
  assert.equal(levittown.latitude, 40.72566);
  assert.equal(levittown.longitude, -73.49765);
  assert.equal(levittown.sourceName, "Daily Voice");

  const denver = byId.get("news-9d9b3ab049e11522");
  assert.equal(denver.reviewStatus, "published");
  assert.equal(denver.verified, true);
  assert.equal(denver.outcome, "serious_injury");
  assert.equal(denver.severity, "high");
  assert.equal(denver.injured, 1);
  assert.equal(denver.victimName, null);
  assert.equal(denver.city, "Denver");
  assert.equal(denver.stateCode, "CO");
  assert.equal(denver.region, "West");
  assert.equal(denver.occurredOn, "2026-11-21");
  assert.equal(denver.crashType, "intersection");
  assert.equal(denver.vehicleType, null);
  assert.equal(denver.roadwayType, "East 16th Avenue");
  assert.match(denver.summary, /serious injuries/);
  assert.match(denver.context, /5:05 a\.m\./);
  assert.equal(denver.latitude, 39.74163);
  assert.equal(denver.longitude, -104.96599);
  assert.equal(denver.sourceName, "Denver Police Department");

  const chester = byId.get("news-9141e8cc60e0fb5a");
  assert.equal(chester.reviewStatus, "published");
  assert.equal(chester.verified, true);
  assert.equal(chester.outcome, "serious_injury");
  assert.equal(chester.severity, "high");
  assert.equal(chester.injured, 1);
  assert.equal(chester.victimName, null);
  assert.equal(chester.city, "Chester");
  assert.equal(chester.stateCode, "VA");
  assert.equal(chester.region, "South");
  assert.equal(chester.occurredOn, "2026-11-21");
  assert.equal(chester.driverStatus, "at_scene");
  assert.equal(chester.lighting, "dark");
  assert.equal(chester.roadwayType, "West Hundred Road");
  assert.match(chester.summary, /broken leg/);
  assert.match(chester.summary, /11:29 p\.m\./);
  assert.match(chester.summary, /Chesterfield County/);
  assert.equal(chester.latitude, 37.34958);
  assert.equal(chester.longitude, -77.3652);
  assert.equal(chester.sourceName, "WRIC");

  const sanAntonio = byId.get("news-65c29f8a0d1ae22e");
  assert.equal(sanAntonio.reviewStatus, "published");
  assert.equal(sanAntonio.verified, true);
  assert.equal(sanAntonio.outcome, "serious_injury");
  assert.equal(sanAntonio.severity, "low");
  assert.equal(sanAntonio.injured, 1);
  assert.equal(sanAntonio.victimName, null);
  assert.equal(sanAntonio.victimAgeBand, "40\u201349");
  assert.equal(sanAntonio.city, "San Antonio");
  assert.equal(sanAntonio.stateCode, "TX");
  assert.equal(sanAntonio.occurredOn, "2026-11-21");
  assert.equal(sanAntonio.crashType, "hit-and-run");
  assert.equal(sanAntonio.driverStatus, "fled");
  assert.equal(sanAntonio.vehicleType, "car");
  assert.equal(sanAntonio.lighting, "dark");
  assert.match(sanAntonio.summary, /42-year-old/);
  assert.match(sanAntonio.summary, /trailer/);
  assert.match(sanAntonio.summary, /10:13 p\.m\./);
  assert.equal(sanAntonio.latitude, 29.58966);
  assert.equal(sanAntonio.longitude, -98.35608);
  assert.equal(sanAntonio.sourceName, "News 4 San Antonio");

  const oceanside = byId.get("news-7697805ea0750ef9");
  assert.equal(oceanside.reviewStatus, "published");
  assert.equal(oceanside.verified, true);
  assert.equal(oceanside.outcome, "serious_injury");
  assert.equal(oceanside.severity, "moderate");
  assert.equal(oceanside.injured, 1);
  assert.equal(oceanside.victimName, "Urian Robinson");
  assert.equal(oceanside.victimAgeBand, "50\u201359");
  assert.equal(oceanside.city, "Oceanside");
  assert.equal(oceanside.stateCode, "WA");
  assert.equal(oceanside.region, "West");
  assert.equal(oceanside.occurredOn, "2026-11-21");
  assert.equal(oceanside.vehicleType, "truck");
  assert.equal(oceanside.crashType, "hit-and-run");
  assert.equal(oceanside.driverStatus, "fled");
  assert.equal(oceanside.helmet, "no");
  assert.equal(oceanside.roadwayType, "State Route 103");
  assert.match(oceanside.summary, /158th Place/);
  assert.match(oceanside.context, /Katie Yarber/);
  assert.equal(oceanside.latitude, 46.41683);
  assert.equal(oceanside.longitude, -124.05402);
  assert.equal(oceanside.sourceName, "Washington State Patrol");

  const garvin = byId.get("news-dafb7a0fa4d253d5");
  assert.equal(garvin.reviewStatus, "published");
  assert.equal(garvin.verified, true);
  assert.equal(garvin.outcome, "serious_injury");
  assert.equal(garvin.severity, "low");
  assert.equal(garvin.injured, 1);
  assert.equal(garvin.victimName, "Bryan Abney");
  assert.equal(garvin.city, "Garvin County");
  assert.equal(garvin.stateCode, "OK");
  assert.equal(garvin.region, "South");
  assert.equal(garvin.occurredOn, "2026-11-20");
  assert.equal(garvin.crashType, "hit-from-behind");
  assert.equal(garvin.vehicleType, "car");
  assert.equal(garvin.roadwayType, "Highway 77");
  assert.equal(garvin.latitude, null);
  assert.equal(garvin.longitude, null);
  assert.match(garvin.summary, /minor/);
  assert.match(garvin.summary, /Tyler Owensby/);
  assert.match(garvin.context, /mini-bike/);
  assert.equal(garvin.sourceName, "KXII");

  const santaBarbara = byId.get("news-437fb008d485f68f");
  assert.equal(santaBarbara.reviewStatus, "pending");
  assert.equal(santaBarbara.verified, false);
  assert.equal(santaBarbara.outcome, "serious_injury");
  assert.equal(santaBarbara.severity, "moderate");
  assert.equal(santaBarbara.city, "Santa Barbara");
  assert.equal(santaBarbara.stateCode, "CA");
  assert.equal(santaBarbara.occurredOn, "2026-11-22");
  assert.equal(santaBarbara.lighting, "dark");
  assert.equal(santaBarbara.vehicleType, "car");
  assert.match(santaBarbara.summary, /parked vehicle/);
  assert.match(santaBarbara.context, /No moving motor vehicle was involved/);
  assert.equal(santaBarbara.latitude, 34.4276);
  assert.equal(santaBarbara.longitude, -119.69994);
  assert.equal(santaBarbara.sourceName, "Noozhawk");

  const clay = byId.get("news-23135c2acff14ac1");
  assert.equal(clay.reviewStatus, "published");
  assert.equal(clay.verified, true);
  assert.equal(clay.outcome, "serious_injury");
  assert.equal(clay.severity, "low");
  assert.equal(clay.victimName, "Zane Fowler");
  assert.equal(clay.victimAgeBand, "10\u201319");
  assert.equal(clay.city, "Green Cove Springs");
  assert.equal(clay.stateCode, "FL");
  assert.equal(clay.region, "South");
  assert.equal(clay.occurredOn, "2026-11-19");
  assert.equal(clay.datePrecision, "day");
  assert.equal(clay.crashType, "hit-and-run");
  assert.equal(clay.driverStatus, "fled");
  assert.equal(clay.vehicleType, "pickup");
  assert.equal(clay.helmet, "yes");
  assert.match(clay.summary, /e-bike/);
  assert.match(clay.summary, /14/);
  assert.match(clay.context, /did not state a crash date/);
  assert.match(clay.context, /Nov\. 19/);
  assert.equal(clay.latitude, 30.04869);
  assert.equal(clay.longitude, -81.8097);
  assert.equal(clay.sourceName, "Action News Jax");

  const roseville = byId.get("news-efbf72d8cc1912b5");
  assert.equal(roseville.reviewStatus, "pending");
  assert.equal(roseville.verified, false);
  assert.equal(roseville.severity, "critical");
  assert.equal(roseville.datePrecision, "day");
  assert.equal(roseville.occurredOn, "2026-11-21");
  assert.match(roseville.summary, /critically injured/);
  assert.match(roseville.context, /no motor vehicle is described/i);
  assert.equal(roseville.latitude, null);

  const publishedRows = [bentonville, levittown, denver, chester, sanAntonio, oceanside, garvin];
  assert.equal(publishedRows.filter((row) => row.outcome === "killed").length, 1);
  assert.equal(publishedRows.filter((row) => row.outcome === "serious_injury").length, 6);
  assert.ok(publishedRows.every((row) => row.verified === true && row.reviewStatus === "published"));
  assert.ok(publishedRows.every((row) => row.ingestSource === "news" && row.datePrecision === "day"));
  assert.equal(santaBarbara.reviewStatus, "pending");
  assert.equal(clay.reviewStatus, "published");
  assert.equal(news.filter((row) => row.victimName === "Jacob Staley").length, 1);
  assert.equal(news.filter((row) => row.victimName === "Bryan Abney").length, 1);
  assert.equal(news.filter((row) => row.victimName === "Zane Fowler").length, 1);
  assert.equal(news.filter((row) => row.city === "Levittown").length, 1);
  assert.equal(news.filter((row) => row.city === "Bentonville").length, 1);
  assert.equal(news.filter((row) => row.city === "Denver" && row.occurredOn === "2026-11-21").length, 1);
  assert.equal(news.filter((row) => row.city === "Chester" && row.occurredOn === "2026-11-21").length, 1);
  assert.equal(news.filter((row) => row.city === "San Antonio" && row.occurredOn === "2026-11-21").length, 1);
  assert.equal(news.filter((row) => row.city === "San Antonio" && row.occurredOn === "2026-11-19").length, 1);
  assert.equal(news.filter((row) => row.city === "Oceanside").length, 3);
  assert.equal(news.filter((row) => row.city === "Garvin County").length, 1);
  assert.equal(news.filter((row) => row.city === "Santa Barbara" && row.occurredOn === "2026-11-22").length, 1);
  assert.equal(news.filter((row) => row.city === "Green Cove Springs").length, 1);
  assert.equal(news.filter((row) => row.city === "Covington" && row.occurredOn === "2026-11-18").length, 1);
  assert.equal(news.filter((row) => row.city === "Wichita Falls").length, 0);

  const ids = new Set(news.map((row) => row.id));
  assert.equal(ids.size, news.length);
  const prepared = prepareImports(root);
  for (const row of [...publishedRows, santaBarbara, clay, roseville]) {
    assert.ok(
      prepared.news.some((item) => item.id === row.id),
      row.id,
    );
  }
});

test("Nov 24 2026 desk sweep publishes confirmed crashes and queues the undated one", () => {
  const news = JSON.parse(readFileSync(join(root, "data/crash-imports/news.json"), "utf8"));
  const byId = new Map(news.map((row) => [row.id, row]));

  const missouri = byId.get("news-243771cfe379e5ce");
  assert.equal(missouri.reviewStatus, "published");
  assert.equal(missouri.verified, true);
  assert.equal(missouri.outcome, "killed");
  assert.equal(missouri.severity, "critical");
  assert.equal(missouri.fatalities, 1);
  assert.equal(missouri.injured, 0);
  assert.equal(missouri.victimName, "Rashil Talreja");
  assert.equal(missouri.victimAgeBand, "10\u201319");
  assert.equal(missouri.city, "Missouri City");
  assert.equal(missouri.stateCode, "TX");
  assert.equal(missouri.region, "South");
  assert.equal(missouri.occurredOn, "2026-11-23");
  assert.equal(missouri.datePrecision, "day");
  assert.equal(missouri.crashType, "intersection");
  assert.equal(missouri.vehicleType, "truck");
  assert.equal(missouri.driverStatus, "at_scene");
  assert.equal(missouri.lighting, "daylight");
  assert.match(missouri.summary, /e-bike|electric bike/);
  assert.match(missouri.summary, /4 p\.m\./);
  assert.match(missouri.summary, /not released/);
  assert.match(missouri.context, /Tuesday/);
  assert.equal(missouri.latitude, null);
  assert.equal(missouri.longitude, null);
  assert.equal(missouri.sourceName, "KHOU");
  assert.ok(news[5].occurredOn >= missouri.occurredOn);

  const brooksville = byId.get("news-2a6db617e5914332");
  assert.equal(brooksville.reviewStatus, "published");
  assert.equal(brooksville.verified, true);
  assert.equal(brooksville.outcome, "killed");
  assert.equal(brooksville.severity, "critical");
  assert.equal(brooksville.fatalities, 1);
  assert.equal(brooksville.injured, 0);
  assert.equal(brooksville.victimName, null);
  assert.equal(brooksville.victimAgeBand, "50\u201359");
  assert.equal(brooksville.city, "Brooksville");
  assert.equal(brooksville.stateCode, "FL");
  assert.equal(brooksville.region, "South");
  assert.equal(brooksville.occurredOn, "2026-11-23");
  assert.equal(brooksville.crashType, "hit-from-behind");
  assert.equal(brooksville.vehicleType, "SUV");
  assert.equal(brooksville.lighting, "dark");
  assert.match(brooksville.summary, /55-year-old/);
  assert.match(brooksville.summary, /5:20 a\.m\./);
  assert.match(brooksville.summary, /not released/);
  assert.match(brooksville.summary, /trailer/);
  assert.equal(brooksville.latitude, 28.53357);
  assert.equal(brooksville.longitude, -82.45452);
  assert.equal(brooksville.sourceName, "Tampa Free Press");

  const broward = byId.get("news-f3f8ed2e386f3cec");
  assert.equal(broward.reviewStatus, "published");
  assert.equal(broward.verified, true);
  assert.equal(broward.outcome, "killed");
  assert.equal(broward.severity, "critical");
  assert.equal(broward.fatalities, 1);
  assert.equal(broward.injured, 0);
  assert.equal(broward.victimName, "Brian Horne");
  assert.equal(broward.victimAgeBand, "50\u201359");
  assert.equal(broward.city, "Broward County");
  assert.equal(broward.stateCode, "FL");
  assert.equal(broward.region, "South");
  assert.equal(broward.occurredOn, "2026-11-22");
  assert.equal(broward.driverStatus, "at_scene");
  assert.equal(broward.vehicleType, "car");
  assert.equal(broward.lighting, "dark");
  assert.match(broward.summary, /58/);
  assert.match(broward.summary, /11:25 p\.m\./);
  assert.match(broward.summary, /Albia Orta/);
  assert.match(broward.context, /Bryan Horne/);
  assert.match(broward.context, /Nov\. 21/);
  assert.equal(broward.latitude, null);
  assert.equal(broward.longitude, null);
  assert.equal(broward.sourceName, "Miami Herald");

  const milford = byId.get("news-5c2bed41dd3149c6");
  assert.equal(milford.reviewStatus, "published");
  assert.equal(milford.verified, true);
  assert.equal(milford.outcome, "serious_injury");
  assert.equal(milford.severity, "high");
  assert.equal(milford.injured, 1);
  assert.equal(milford.fatalities, 0);
  assert.equal(milford.victimName, null);
  assert.equal(milford.city, "Milford");
  assert.equal(milford.stateCode, "CT");
  assert.equal(milford.region, "Northeast");
  assert.equal(milford.occurredOn, "2026-11-19");
  assert.equal(milford.vehicleType, "SUV");
  assert.equal(milford.lighting, "dark");
  assert.match(milford.summary, /8:33 p\.m\./);
  assert.match(milford.summary, /Buick/);
  assert.match(milford.summary, /not released/);
  assert.equal(milford.latitude, 41.23936);
  assert.equal(milford.longitude, -73.03515);
  assert.equal(milford.sourceName, "Patch");

  const victorville = byId.get("news-5fd1894a41138710");
  assert.equal(victorville.reviewStatus, "published");
  assert.equal(victorville.verified, true);
  assert.equal(victorville.outcome, "serious_injury");
  assert.equal(victorville.severity, "low");
  assert.equal(victorville.injured, 1);
  assert.equal(victorville.victimName, null);
  assert.equal(victorville.city, "Victorville");
  assert.equal(victorville.stateCode, "CA");
  assert.equal(victorville.region, "West");
  assert.equal(victorville.occurredOn, "2026-11-23");
  assert.equal(victorville.crashType, "hit-and-run");
  assert.equal(victorville.driverStatus, "fled");
  assert.equal(victorville.vehicleType, "truck");
  assert.match(victorville.summary, /minor/);
  assert.match(victorville.summary, /12:25 p\.m\./);
  assert.match(victorville.context, /Nisqualli/);
  assert.equal(victorville.latitude, 34.48552);
  assert.equal(victorville.longitude, -117.29015);
  assert.equal(victorville.sourceName, "Victor Valley News");

  const jacksonville = byId.get("news-5ae406301eacfc47");
  assert.equal(jacksonville.reviewStatus, "pending");
  assert.equal(jacksonville.verified, false);
  assert.equal(jacksonville.outcome, "serious_injury");
  assert.equal(jacksonville.severity, "critical");
  assert.equal(jacksonville.city, "Jacksonville");
  assert.equal(jacksonville.stateCode, "FL");
  assert.equal(jacksonville.region, "South");
  assert.equal(jacksonville.occurredOn, "2026-11-23");
  assert.equal(jacksonville.datePrecision, "published");
  assert.equal(jacksonville.vehicleType, "pickup");
  assert.match(jacksonville.summary, /life-threatening/);
  assert.match(jacksonville.summary, /e-bike|electric bicycle/);
  assert.match(jacksonville.context, /does not state a crash date/);
  assert.equal(jacksonville.latitude, 30.22312);
  assert.equal(jacksonville.longitude, -81.79805);
  assert.equal(jacksonville.sourceName, "News4JAX");

  const flores = byId.get("news-58a1fec020cdce9a");
  assert.equal(flores.victimName, "Ralph Flores");
  assert.equal(flores.reviewStatus, "published");
  const robinson = byId.get("news-7697805ea0750ef9");
  assert.equal(robinson.victimName, "Urian Robinson");
  const klier = byId.get("news-ca26afb67b64c393");
  assert.equal(klier.victimName, "Aaron \"AJ\" Klier");
  const harrisburg = byId.get("news-ac915ddd9a92b9ab");
  assert.equal(harrisburg.driverStatus, "at_scene");
  assert.match(harrisburg.context, /900 block/);

  const publishedRows = [missouri, brooksville, broward, milford, victorville];
  assert.equal(publishedRows.filter((row) => row.outcome === "killed").length, 3);
  assert.equal(publishedRows.filter((row) => row.outcome === "serious_injury").length, 2);
  assert.ok(publishedRows.every((row) => row.verified === true && row.reviewStatus === "published"));
  assert.ok(publishedRows.every((row) => row.ingestSource === "news" && row.datePrecision === "day"));
  assert.equal(jacksonville.reviewStatus, "pending");
  assert.equal(news.filter((row) => row.victimName === "Brian Horne").length, 1);
  assert.equal(news.filter((row) => row.victimName === "Ralph Flores").length, 1);
  assert.equal(news.filter((row) => row.victimName === "Urian Robinson").length, 1);
  assert.equal(news.filter((row) => row.victimName === "Aaron \"AJ\" Klier").length, 1);
  assert.equal(news.filter((row) => row.city === "Missouri City").length, 1);
  assert.equal(news.filter((row) => row.city === "Brooksville").length, 1);
  assert.equal(news.filter((row) => row.city === "Broward County").length, 1);
  assert.equal(news.filter((row) => row.city === "Milford" && row.stateCode === "CT").length, 2);
  assert.equal(news.filter((row) => row.city === "Milford" && row.stateCode === "MA").length, 1);
  assert.equal(news.filter((row) => row.city === "Victorville").length, 1);
  assert.equal(news.filter((row) => row.city === "Jacksonville" && row.occurredOn !== "2026-11-30").length, 5);
  assert.equal(news.filter((row) => row.city === "Levittown").length, 1);
  assert.equal(news.filter((row) => row.city === "Westchester" && row.occurredOn === "2026-11-20").length, 1);
  assert.equal(news.filter((row) => row.city === "Oceanside").length, 3);
  assert.equal(news.filter((row) => row.victimName === "Vincent Stanley Benfell").length, 0);

  const ids = new Set(news.map((row) => row.id));
  assert.equal(ids.size, news.length);
  const prepared = prepareImports(root);
  for (const row of [...publishedRows, jacksonville, flores, robinson, klier]) {
    assert.ok(
      prepared.news.some((item) => item.id === row.id),
      row.id,
    );
  }
});

test("Nov 25 2026 desk sweep publishes confirmed crashes and queues the incomplete ones", () => {
  const news = JSON.parse(readFileSync(join(root, "data/crash-imports/news.json"), "utf8"));
  const byId = new Map(news.map((row) => [row.id, row]));

  const manhattan = byId.get("news-4503b525e2316a02");
  assert.equal(manhattan.reviewStatus, "published");
  assert.equal(manhattan.verified, true);
  assert.equal(manhattan.outcome, "killed");
  assert.equal(manhattan.severity, "critical");
  assert.equal(manhattan.fatalities, 1);
  assert.equal(manhattan.injured, 0);
  assert.equal(manhattan.victimName, "Dhruv Rana");
  assert.equal(manhattan.victimAgeBand, "20\u201329");
  assert.equal(manhattan.city, "Manhattan");
  assert.equal(manhattan.stateCode, "NY");
  assert.equal(manhattan.region, "Northeast");
  assert.equal(manhattan.occurredOn, "2026-11-24");
  assert.equal(manhattan.crashType, "intersection");
  assert.equal(manhattan.vehicleType, "SUV");
  assert.equal(manhattan.driverStatus, "at_scene");
  assert.equal(manhattan.lighting, "dark");
  assert.match(manhattan.summary, /Citi Bike/);
  assert.match(manhattan.summary, /6:50 p\.m\./);
  assert.match(manhattan.summary, /Dhruv Rana/);
  assert.match(manhattan.summary, /23-year-old/);
  assert.equal(manhattan.latitude, 40.73975);
  assert.equal(manhattan.longitude, -74.00252);
  assert.equal(manhattan.sourceName, "New York Post");
  assert.ok(news[5].occurredOn >= manhattan.occurredOn);

  const fresno = byId.get("news-fa6fccdb7ea87a2a");
  assert.equal(fresno.reviewStatus, "published");
  assert.equal(fresno.verified, true);
  assert.equal(fresno.outcome, "killed");
  assert.equal(fresno.severity, "critical");
  assert.equal(fresno.fatalities, 1);
  assert.equal(fresno.injured, 0);
  assert.equal(fresno.victimName, "Arthur Warren");
  assert.equal(fresno.victimAgeBand, "60\u201369");
  assert.equal(fresno.city, "Fresno");
  assert.equal(fresno.stateCode, "CA");
  assert.equal(fresno.region, "West");
  assert.equal(fresno.occurredOn, "2026-11-24");
  assert.equal(fresno.crashType, "hit-and-run");
  assert.equal(fresno.driverStatus, "fled");
  assert.equal(fresno.vehicleType, "car");
  assert.equal(fresno.lighting, "dark");
  assert.match(fresno.summary, /6:41 p\.m\./);
  assert.match(fresno.summary, /Arthur Warren/);
  assert.match(fresno.summary, /red light/);
  assert.match(fresno.context, /no vehicle description/);
  assert.equal(fresno.latitude, 36.71415);
  assert.equal(fresno.longitude, -119.79074);
  assert.equal(fresno.sourceName, "KMPH");

  const culver = byId.get("news-5a385195aa0522ac");
  assert.equal(culver.reviewStatus, "published");
  assert.equal(culver.verified, true);
  assert.equal(culver.outcome, "killed");
  assert.equal(culver.severity, "critical");
  assert.equal(culver.fatalities, 1);
  assert.equal(culver.injured, 0);
  assert.equal(culver.victimName, "Lorelei Laird");
  assert.equal(culver.victimAgeBand, "40\u201349");
  assert.equal(culver.city, "Culver City");
  assert.equal(culver.stateCode, "CA");
  assert.equal(culver.region, "West");
  assert.equal(culver.occurredOn, "2026-11-17");
  assert.equal(culver.driverStatus, "at_scene");
  assert.equal(culver.crashType, "intersection");
  assert.equal(culver.lighting, "daylight");
  assert.match(culver.summary, /47/);
  assert.match(culver.summary, /Nov\. 23/);
  assert.match(culver.summary, /Lorelei Laird/);
  assert.match(culver.context, /Braddock Drive/);
  assert.equal(culver.latitude, 34.00289);
  assert.equal(culver.longitude, -118.40682);
  assert.equal(culver.sourceName, "MyNewsLA");

  const glenEllyn = byId.get("news-cf8ab27ee5063b64");
  assert.equal(glenEllyn.reviewStatus, "published");
  assert.equal(glenEllyn.verified, true);
  assert.equal(glenEllyn.outcome, "killed");
  assert.equal(glenEllyn.severity, "critical");
  assert.equal(glenEllyn.fatalities, 1);
  assert.equal(glenEllyn.injured, 0);
  assert.equal(glenEllyn.victimName, "Jhon Wang");
  assert.equal(glenEllyn.victimAgeBand, "70\u201379");
  assert.equal(glenEllyn.city, "Glen Ellyn");
  assert.equal(glenEllyn.stateCode, "IL");
  assert.equal(glenEllyn.region, "Midwest");
  assert.equal(glenEllyn.occurredOn, "2026-11-20");
  assert.equal(glenEllyn.crashType, "hit-and-run");
  assert.equal(glenEllyn.driverStatus, "charged");
  assert.equal(glenEllyn.vehicleType, "pickup");
  assert.equal(glenEllyn.lighting, "daylight");
  assert.match(glenEllyn.summary, /73/);
  assert.match(glenEllyn.summary, /Dawid Smoter/);
  assert.match(glenEllyn.context, /not been released/);
  assert.equal(glenEllyn.latitude, 41.89793);
  assert.equal(glenEllyn.longitude, -88.06348);
  assert.equal(glenEllyn.sourceName, "Daily Herald");

  const yuma = byId.get("news-b1518ce9b959c294");
  assert.equal(yuma.reviewStatus, "published");
  assert.equal(yuma.verified, true);
  assert.equal(yuma.outcome, "serious_injury");
  assert.equal(yuma.severity, "high");
  assert.equal(yuma.injured, 1);
  assert.equal(yuma.fatalities, 0);
  assert.equal(yuma.victimName, null);
  assert.equal(yuma.victimAgeBand, "70\u201379");
  assert.equal(yuma.city, "Yuma");
  assert.equal(yuma.stateCode, "AZ");
  assert.equal(yuma.region, "West");
  assert.equal(yuma.occurredOn, "2026-11-23");
  assert.equal(yuma.crashType, "intersection");
  assert.equal(yuma.vehicleType, "pickup");
  assert.equal(yuma.lighting, "daylight");
  assert.match(yuma.summary, /74-year-old/);
  assert.match(yuma.summary, /10:42 a\.m\./);
  assert.match(yuma.summary, /e-bike|electric bicycle/);
  assert.match(yuma.context, /F-150/);
  assert.equal(yuma.latitude, 32.63423);
  assert.equal(yuma.longitude, -114.38411);
  assert.equal(yuma.sourceName, "Yuma Sun");

  const florhamNew = byId.get("news-c29f739d64e36863");
  assert.equal(florhamNew.reviewStatus, "published");
  assert.equal(florhamNew.verified, true);
  assert.equal(florhamNew.outcome, "serious_injury");
  assert.equal(florhamNew.severity, "moderate");
  assert.equal(florhamNew.injured, 1);
  assert.equal(florhamNew.victimName, null);
  assert.equal(florhamNew.city, "Florham Park");
  assert.equal(florhamNew.stateCode, "NJ");
  assert.equal(florhamNew.region, "Northeast");
  assert.equal(florhamNew.occurredOn, "2026-10-24");
  assert.equal(florhamNew.crashType, "hit-and-run");
  assert.equal(florhamNew.driverStatus, "charged");
  assert.match(florhamNew.summary, /3:30 p\.m\./);
  assert.match(florhamNew.summary, /Akintayo Fafesobi/);
  assert.match(florhamNew.summary, /not released/);
  assert.equal(florhamNew.latitude, null);
  assert.equal(florhamNew.longitude, null);
  assert.equal(florhamNew.sourceName, "WRNJ");

  const eureka = byId.get("news-66a3d21161799c52");
  assert.equal(eureka.reviewStatus, "pending");
  assert.equal(eureka.verified, false);
  assert.equal(eureka.outcome, "serious_injury");
  assert.equal(eureka.city, "Eureka");
  assert.equal(eureka.stateCode, "CA");
  assert.equal(eureka.region, "West");
  assert.equal(eureka.occurredOn, "2026-11-23");
  assert.equal(eureka.datePrecision, "day");
  assert.equal(eureka.victimAgeBand, "70\u201379");
  assert.match(eureka.summary, /79-year-old/);
  assert.match(eureka.summary, /11:15 a\.m\./);
  assert.match(eureka.context, /extent of the man's injuries was not immediately known/);
  assert.equal(eureka.latitude, 40.80385);
  assert.equal(eureka.longitude, -124.14929);
  assert.equal(eureka.sourceName, "Redheaded Blackbelt");

  const phoenixDeath = byId.get("news-6c8373ee0e5c662e");
  assert.equal(phoenixDeath.reviewStatus, "pending");
  assert.equal(phoenixDeath.verified, false);
  assert.equal(phoenixDeath.outcome, "killed");
  assert.equal(phoenixDeath.severity, "critical");
  assert.equal(phoenixDeath.fatalities, 1);
  assert.equal(phoenixDeath.victimName, "Christopher David Callaway");
  assert.equal(phoenixDeath.victimAgeBand, "50\u201359");
  assert.equal(phoenixDeath.city, "Phoenix");
  assert.equal(phoenixDeath.stateCode, "AZ");
  assert.equal(phoenixDeath.occurredOn, "2026-11-22");
  assert.equal(phoenixDeath.vehicleType, null);
  assert.match(phoenixDeath.summary, /56/);
  assert.match(phoenixDeath.summary, /6 a\.m\./);
  assert.match(phoenixDeath.context, /no motor vehicle/i);
  assert.equal(phoenixDeath.latitude, 33.58206);
  assert.equal(phoenixDeath.longitude, -112.09126);
  assert.equal(phoenixDeath.sourceName, "FOX 10");

  const talreja = byId.get("news-243771cfe379e5ce");
  assert.equal(talreja.victimName, "Rashil Talreja");
  assert.equal(talreja.reviewStatus, "published");
  const fowler = byId.get("news-23135c2acff14ac1");
  assert.equal(fowler.reviewStatus, "published");
  assert.equal(fowler.occurredOn, "2026-11-19");
  const hupcey = byId.get("news-39cc0958776c0275");
  assert.equal(hupcey.reviewStatus, "published");
  assert.equal(hupcey.driverStatus, "charged");
  assert.match(hupcey.summary, /Joseph Hupcey/);
  const woodland = byId.get("news-140737f3f06c032f");
  assert.equal(woodland.victimAgeBand, "20\u201329");
  assert.match(woodland.summary, /20-year-old/);
  const harrisburg = byId.get("news-ac915ddd9a92b9ab");
  assert.equal(harrisburg.occurredOn, "2026-11-20");
  assert.equal(harrisburg.roadwayType, "Maclay Street");

  const publishedRows = [manhattan, fresno, culver, glenEllyn, yuma, florhamNew];
  assert.equal(publishedRows.filter((row) => row.outcome === "killed").length, 4);
  assert.equal(publishedRows.filter((row) => row.outcome === "serious_injury").length, 2);
  assert.ok(publishedRows.every((row) => row.verified === true && row.reviewStatus === "published"));
  assert.ok(publishedRows.every((row) => row.ingestSource === "news" && row.datePrecision === "day"));
  assert.equal(eureka.reviewStatus, "pending");
  assert.equal(phoenixDeath.reviewStatus, "pending");
  assert.equal(news.filter((row) => row.victimName === "Jhon Wang").length, 1);
  assert.equal(news.filter((row) => row.victimName === "Christopher David Callaway").length, 1);
  assert.equal(news.filter((row) => row.victimName === "Rashil Talreja").length, 1);
  assert.equal(news.filter((row) => row.victimName === "Zane Fowler").length, 1);
  assert.equal(news.filter((row) => row.city === "Fresno").length, 2);
  assert.equal(news.filter((row) => row.city === "Manhattan").length, 1);
  assert.equal(news.filter((row) => row.city === "Culver City").length, 1);
  assert.equal(news.filter((row) => row.city === "Glen Ellyn").length, 1);
  assert.equal(news.filter((row) => row.city === "Yuma").length, 1);
  assert.equal(news.filter((row) => row.city === "Eureka").length, 1);
  assert.equal(news.filter((row) => row.city === "Florham Park").length, 2);
  assert.equal(news.filter((row) => row.city === "Woodland Hills").length, 1);
  assert.equal(news.filter((row) => row.victimName === "Dallin Persons").length, 0);
  assert.equal(news.filter((row) => row.victimName === "Vincent Stanley Benfell").length, 0);

  const ids = new Set(news.map((row) => row.id));
  assert.equal(ids.size, news.length);
  const prepared = prepareImports(root);
  for (const row of [...publishedRows, eureka, phoenixDeath, talreja, fowler, hupcey]) {
    assert.ok(
      prepared.news.some((item) => item.id === row.id),
      row.id,
    );
  }
});

test("Nov 26 2026 desk sweep publishes confirmed crashes and keeps the incomplete ones pending", () => {
  const news = JSON.parse(readFileSync(join(root, "data/crash-imports/news.json"), "utf8"));
  const byId = new Map(news.map((row) => [row.id, row]));

  const ormond = byId.get("news-a84ee5d9337040f5");
  assert.equal(ormond.reviewStatus, "published");
  assert.equal(ormond.verified, true);
  assert.equal(ormond.outcome, "killed");
  assert.equal(ormond.severity, "critical");
  assert.equal(ormond.fatalities, 1);
  assert.equal(ormond.injured, 0);
  assert.equal(ormond.victimName, "Robert Jeffrey Real");
  assert.equal(ormond.victimAgeBand, "70\u201379");
  assert.equal(ormond.city, "Ormond Beach");
  assert.equal(ormond.stateCode, "FL");
  assert.equal(ormond.region, "South");
  assert.equal(ormond.occurredOn, "2026-11-20");
  assert.equal(ormond.crashType, "other");
  assert.equal(ormond.vehicleType, "SUV");
  assert.equal(ormond.driverStatus, "at_scene");
  assert.equal(ormond.lighting, "dark");
  assert.equal(ormond.roadwayType, "South Nova Road");
  assert.match(ormond.summary, /79/);
  assert.match(ormond.summary, /outside travel lane/);
  assert.equal(ormond.latitude, 29.27731);
  assert.equal(ormond.longitude, -81.08296);
  assert.equal(ormond.locationPrecision, "town");
  assert.equal(ormond.sourceName, "Observer Local News");

  const waldorf = byId.get("news-83472afd2cb620d5");
  assert.equal(waldorf.reviewStatus, "published");
  assert.equal(waldorf.verified, true);
  assert.equal(waldorf.outcome, "serious_injury");
  assert.equal(waldorf.severity, "low");
  assert.equal(waldorf.injured, 1);
  assert.equal(waldorf.fatalities, 0);
  assert.equal(waldorf.victimName, null);
  assert.equal(waldorf.city, "Waldorf");
  assert.equal(waldorf.stateCode, "MD");
  assert.equal(waldorf.region, "South");
  assert.equal(waldorf.occurredOn, "2026-11-25");
  assert.equal(waldorf.crashType, "intersection");
  assert.equal(waldorf.lighting, "daylight");
  assert.match(waldorf.summary, /2:23 p\.m\./);
  assert.match(waldorf.summary, /priority 3/);
  assert.match(waldorf.context, /no pin/);
  assert.equal(waldorf.latitude, null);
  assert.equal(waldorf.longitude, null);
  assert.equal(waldorf.sourceName, "The BayNet");
  assert.ok(news[5].occurredOn >= waldorf.occurredOn);

  const citrus = byId.get("news-4c57407f8d3b2cce");
  assert.equal(citrus.reviewStatus, "published");
  assert.equal(citrus.verified, true);
  assert.equal(citrus.outcome, "serious_injury");
  assert.equal(citrus.severity, "low");
  assert.equal(citrus.injured, 1);
  assert.equal(citrus.victimName, null);
  assert.equal(citrus.city, "Citrus Heights");
  assert.equal(citrus.stateCode, "CA");
  assert.equal(citrus.region, "West");
  assert.equal(citrus.occurredOn, "2026-11-24");
  assert.equal(citrus.crashType, "right-hook");
  assert.equal(citrus.driverStatus, "at_scene");
  assert.equal(citrus.lighting, "dark");
  assert.match(citrus.summary, /minor/);
  assert.match(citrus.summary, /6 p\.m\./);
  assert.match(citrus.summary, /juvenile/);
  assert.equal(citrus.latitude, 38.67832);
  assert.equal(citrus.longitude, -121.29245);
  assert.equal(citrus.sourceName, "Citrus Heights Sentinel");

  const wyckoff = byId.get("news-5ab2de24b6a9681b");
  assert.equal(wyckoff.reviewStatus, "published");
  assert.equal(wyckoff.verified, true);
  assert.equal(wyckoff.outcome, "serious_injury");
  assert.equal(wyckoff.severity, "moderate");
  assert.equal(wyckoff.injured, 1);
  assert.equal(wyckoff.victimName, null);
  assert.equal(wyckoff.victimAgeBand, "50\u201359");
  assert.equal(wyckoff.city, "Wyckoff");
  assert.equal(wyckoff.stateCode, "NJ");
  assert.equal(wyckoff.region, "Northeast");
  assert.equal(wyckoff.occurredOn, "2026-11-21");
  assert.equal(wyckoff.vehicleType, "car");
  assert.equal(wyckoff.driverStatus, "at_scene");
  assert.equal(wyckoff.lighting, "daylight");
  assert.match(wyckoff.summary, /Mustang/);
  assert.match(wyckoff.summary, /3 p\.m\./);
  assert.match(wyckoff.summary, /not released/);
  assert.match(wyckoff.context, /SUV/);
  assert.equal(wyckoff.latitude, 41.02056);
  assert.equal(wyckoff.longitude, -74.1672);
  assert.equal(wyckoff.sourceName, "TAPinto");

  const atlantic = byId.get("news-b518a86415e3d86d");
  assert.equal(atlantic.reviewStatus, "published");
  assert.equal(atlantic.verified, true);
  assert.equal(atlantic.outcome, "serious_injury");
  assert.equal(atlantic.severity, "high");
  assert.equal(atlantic.injured, 4);
  assert.equal(atlantic.fatalities, 0);
  assert.equal(atlantic.victimName, null);
  assert.equal(atlantic.city, "Jacksonville");
  assert.equal(atlantic.stateCode, "FL");
  assert.equal(atlantic.region, "South");
  assert.equal(atlantic.occurredOn, "2026-11-21");
  assert.equal(atlantic.crashType, "hit-and-run");
  assert.equal(atlantic.driverStatus, "charged");
  assert.equal(atlantic.vehicleType, "car");
  assert.equal(atlantic.helmet, "no");
  assert.equal(atlantic.lighting, "dark");
  assert.match(atlantic.summary, /Kyle Kenneth Roman/);
  assert.match(atlantic.summary, /7:20 p\.m\./);
  assert.match(atlantic.context, /Indian Springs Road/);
  assert.match(atlantic.context, /Shindler Drive/);
  assert.equal(atlantic.latitude, 30.31934);
  assert.equal(atlantic.longitude, -81.46993);
  assert.equal(atlantic.sourceName, "News4JAX");

  const shindler = byId.get("news-5ae406301eacfc47");
  assert.equal(shindler.reviewStatus, "pending");
  assert.equal(shindler.verified, false);
  assert.equal(shindler.datePrecision, "published");
  assert.equal(shindler.roadwayType, "Shindler Drive");
  assert.match(shindler.context, /does not state a crash date/);
  assert.match(shindler.context, /different event/);

  const phoenixDeath = byId.get("news-6c8373ee0e5c662e");
  assert.equal(phoenixDeath.reviewStatus, "pending");
  assert.equal(phoenixDeath.verified, false);
  assert.equal(phoenixDeath.victimName, "Christopher David Callaway");
  assert.equal(phoenixDeath.vehicleType, null);
  assert.match(phoenixDeath.context, /no motor vehicle/i);
  assert.match(phoenixDeath.context, /YourValley/);

  const culver = byId.get("news-5a385195aa0522ac");
  assert.equal(culver.victimName, "Lorelei Laird");
  const fresno = byId.get("news-fa6fccdb7ea87a2a");
  assert.equal(fresno.victimName, "Arthur Warren");
  assert.equal(fresno.victimAgeBand, "60\u201369");
  const manhattan = byId.get("news-4503b525e2316a02");
  assert.equal(manhattan.victimName, "Dhruv Rana");
  const woodland = byId.get("news-140737f3f06c032f");
  assert.equal(woodland.occurredOn, "2026-11-03");
  assert.equal(woodland.city, "Woodland Hills");

  const publishedRows = [ormond, waldorf, citrus, wyckoff, atlantic];
  assert.equal(publishedRows.filter((row) => row.outcome === "killed").length, 1);
  assert.equal(publishedRows.filter((row) => row.outcome === "serious_injury").length, 4);
  assert.ok(publishedRows.every((row) => row.verified === true && row.reviewStatus === "published"));
  assert.ok(publishedRows.every((row) => row.ingestSource === "news" && row.datePrecision === "day"));
  assert.equal(news.filter((row) => row.victimName === "Robert Jeffrey Real").length, 1);
  assert.equal(news.filter((row) => row.victimName === "Lorelei Laird").length, 1);
  assert.equal(news.filter((row) => row.victimName === "Arthur Warren").length, 1);
  assert.equal(news.filter((row) => row.victimName === "Dhruv Rana").length, 1);
  assert.equal(news.filter((row) => row.city === "Ormond Beach").length, 1);
  assert.equal(news.filter((row) => row.city === "Waldorf").length, 1);
  assert.equal(news.filter((row) => row.city === "Citrus Heights").length, 1);
  assert.equal(news.filter((row) => row.city === "Wyckoff").length, 1);
  assert.equal(news.filter((row) => row.city === "Jacksonville" && row.occurredOn !== "2026-11-30").length, 5);
  assert.equal(news.filter((row) => row.city === "Woodland Hills").length, 1);
  assert.equal(news.filter((row) => row.city === "Florham Park").length, 2);

  const ids = new Set(news.map((row) => row.id));
  assert.equal(ids.size, news.length);
  const prepared = prepareImports(root);
  for (const row of [...publishedRows, shindler, phoenixDeath, culver, fresno, manhattan]) {
    assert.ok(
      prepared.news.some((item) => item.id === row.id),
      row.id,
    );
  }
});

test("Nov 28 2026 desk sweep records the Harrisburg death, and the New Orleans filing is pending after the police correction", () => {
  const news = JSON.parse(readFileSync(join(root, "data/crash-imports/news.json"), "utf8"));
  const byId = new Map(news.map((row) => [row.id, row]));

  const newOrleans = byId.get("news-a16945c5a40928cb");
  assert.equal(newOrleans.reviewStatus, "pending");
  assert.equal(newOrleans.verified, false);
  assert.equal(newOrleans.ingestSource, "news");
  assert.equal(newOrleans.datePrecision, "day");
  assert.equal(newOrleans.outcome, "killed");
  assert.equal(newOrleans.severity, "critical");
  assert.equal(newOrleans.fatalities, 1);
  assert.equal(newOrleans.injured, 0);
  assert.equal(newOrleans.victimName, null);
  assert.equal(newOrleans.victimAgeBand, null);
  assert.equal(newOrleans.driverStatus, "at_scene");
  assert.equal(newOrleans.vehicleType, null);
  assert.equal(newOrleans.crashType, "intersection");
  assert.equal(newOrleans.roadwayType, "North Claiborne Avenue");
  assert.equal(newOrleans.lighting, "dark");
  assert.equal(newOrleans.city, "New Orleans");
  assert.equal(newOrleans.stateCode, "LA");
  assert.equal(newOrleans.region, "South");
  assert.equal(newOrleans.country, "United States");
  assert.equal(newOrleans.occurredOn, "2026-11-27");
  assert.equal(newOrleans.locationPrecision, "town");
  assert.equal(newOrleans.latitude, 29.96374);
  assert.equal(newOrleans.longitude, -90.00588);
  assert.match(newOrleans.summary, /7:20 p\.m\./);
  assert.match(newOrleans.summary, /Delery Street/);
  assert.match(newOrleans.summary, /Lower Ninth Ward/);
  assert.match(newOrleans.summary, /not released/);
  assert.match(newOrleans.summary, /wheelchair/);
  assert.match(newOrleans.context, /Pending because/);
  assert.match(newOrleans.context, /NOLA\.com/);
  assert.match(newOrleans.context, /FOX 8/);
  assert.match(newOrleans.context, /Tricou/);
  assert.match(newOrleans.context, /Census Bureau/);
  assert.equal(newOrleans.sourceName, "WWLTV");
  assert.equal(
    newOrleans.sourceUrl,
    "https://www.wwltv.com/article/news/local/bicyclist-hit-and-killed-in-lower-ninth-ward-police-say-new-orleans/289-a5adb257-2498-438f-bb67-e8995e9881ba",
  );
  assert.ok(news[5].occurredOn >= newOrleans.occurredOn);

  const harrisburg = byId.get("news-ac915ddd9a92b9ab");
  assert.equal(harrisburg.outcome, "killed");
  assert.equal(harrisburg.fatalities, 1);
  assert.equal(harrisburg.injured, 0);
  assert.equal(harrisburg.severity, "critical");
  assert.equal(harrisburg.victimName, "Mike Fleming");
  assert.equal(harrisburg.victimAgeBand, "60\u201369");
  assert.equal(harrisburg.id, "news-ac915ddd9a92b9ab");
  assert.equal(harrisburg.sourceName, "WGAL");
  assert.match(harrisburg.title, /Mike Fleming killed on Maclay Street in Harrisburg/);
  assert.match(harrisburg.summary, /Susquehanna Township/);
  assert.match(harrisburg.summary, /Dauphin County/);
  assert.match(harrisburg.context, /pennlive\.com/);

  assert.equal(news.filter((row) => row.city === "New Orleans" && row.occurredOn === "2026-11-27").length, 1);
  assert.equal(news.filter((row) => row.victimName === "Mike Fleming").length, 1);
  assert.equal(news.filter((row) => row.city === "Harrisburg" && row.occurredOn === "2026-11-20").length, 1);

  const ids = new Set(news.map((row) => row.id));
  assert.equal(ids.size, news.length);
  const prepared = prepareImports(root);
  for (const row of [newOrleans, harrisburg]) {
    assert.ok(
      prepared.news.some((item) => item.id === row.id),
      row.id,
    );
  }
});

test("Nov 29 2026 desk sweep publishes the Kailua and Austin deaths", () => {
  const news = JSON.parse(readFileSync(join(root, "data/crash-imports/news.json"), "utf8"));
  const byId = new Map(news.map((row) => [row.id, row]));

  const kailua = byId.get("news-c4999c857b0795e7");
  assert.equal(kailua.reviewStatus, "published");
  assert.equal(kailua.verified, true);
  assert.equal(kailua.ingestSource, "news");
  assert.equal(kailua.datePrecision, "day");
  assert.equal(kailua.outcome, "killed");
  assert.equal(kailua.severity, "critical");
  assert.equal(kailua.fatalities, 1);
  assert.equal(kailua.injured, 0);
  assert.equal(kailua.victimName, "Lyndon Gaines");
  assert.equal(kailua.victimAgeBand, "10\u201319");
  assert.equal(kailua.driverStatus, "charged");
  assert.equal(kailua.vehicleType, "car");
  assert.equal(kailua.crashType, "hit-from-behind");
  assert.equal(kailua.roadwayType, "Oneawa Street");
  assert.equal(kailua.lighting, "dark");
  assert.equal(kailua.helmet, "worn");
  assert.equal(kailua.city, "Kailua");
  assert.equal(kailua.stateCode, "HI");
  assert.equal(kailua.region, "West");
  assert.equal(kailua.country, "United States");
  assert.equal(kailua.occurredOn, "2026-11-28");
  assert.equal(kailua.locationPrecision, "town");
  assert.equal(kailua.latitude, 21.40783);
  assert.equal(kailua.longitude, -157.75238);
  assert.match(kailua.summary, /2:40 a\.m\./);
  assert.match(kailua.summary, /15-year-old/);
  assert.match(kailua.summary, /Kaha Street/);
  assert.match(kailua.summary, /Lyndon Gaines/);
  assert.match(kailua.summary, /negligent homicide/);
  assert.match(kailua.context, /KITV/);
  assert.match(kailua.context, /Hawaii News Now/);
  assert.match(kailua.context, /e-motorcycle/);
  assert.match(kailua.context, /North Kainalu Drive/);
  assert.match(kailua.context, /Census Bureau/);
  assert.match(kailua.context, /not a surveyed crash coordinate/);
  assert.equal(kailua.sourceName, "Honolulu Star-Advertiser");
  assert.equal(
    kailua.sourceUrl,
    "https://www.staradvertiser.com/2026/11/28/breaking-news/boy-15-killed-after-suspected-drunk-driver-crashes-into-e-bicycle-in-kailua/",
  );
  assert.ok(news[5].occurredOn >= kailua.occurredOn);

  const austin = byId.get("news-699bad716432f009");
  assert.equal(austin.reviewStatus, "published");
  assert.equal(austin.verified, true);
  assert.equal(austin.ingestSource, "news");
  assert.equal(austin.datePrecision, "day");
  assert.equal(austin.outcome, "killed");
  assert.equal(austin.severity, "critical");
  assert.equal(austin.fatalities, 1);
  assert.equal(austin.injured, 0);
  assert.equal(austin.victimName, null);
  assert.equal(austin.victimAgeBand, null);
  assert.equal(austin.driverStatus, "charged");
  assert.equal(austin.vehicleType, null);
  assert.equal(austin.crashType, "other");
  assert.equal(austin.roadwayType, "North Lamar Boulevard");
  assert.equal(austin.lighting, "dark");
  assert.equal(austin.helmet, "unknown");
  assert.equal(austin.city, "Austin");
  assert.equal(austin.stateCode, "TX");
  assert.equal(austin.region, "South");
  assert.equal(austin.country, "United States");
  assert.equal(austin.occurredOn, "2026-11-27");
  assert.equal(austin.locationPrecision, "town");
  assert.equal(austin.latitude, 30.36315);
  assert.equal(austin.longitude, -97.69695);
  assert.match(austin.summary, /11:55 p\.m\./);
  assert.match(austin.summary, /9300 block/);
  assert.match(austin.summary, /Rundberg Lane/);
  assert.match(austin.summary, /not released/);
  assert.match(austin.summary, /arrested/);
  assert.match(austin.context, /CBS Austin/);
  assert.match(austin.context, /Cooper Drive/);
  assert.match(austin.context, /Loyola Lane/);
  assert.match(austin.context, /Census Bureau/);
  assert.match(austin.context, /not a surveyed crash coordinate/);
  assert.equal(austin.sourceName, "KVUE");
  assert.equal(
    austin.sourceUrl,
    "https://www.kvue.com/article/news/local/bicyclist-killed-crash-north-austin-texas-lamar-boulevard/269-8ce65933-4b91-4dbf-819b-54db35725370",
  );

  const earlierKailua = byId.get("news-060592f408cd3777");
  assert.equal(earlierKailua.occurredOn, "2026-11-17");
  assert.equal(earlierKailua.roadwayType, "North Kainalu Drive");
  const loyola = byId.get("news-3f324f1f132214f8");
  assert.equal(loyola.occurredOn, "2026-10-29");
  assert.equal(loyola.roadwayType, "Loyola Lane");

  assert.equal(news.filter((row) => row.city === "Kailua" && row.occurredOn === "2026-11-28").length, 1);
  assert.equal(news.filter((row) => row.city === "Kailua" && row.occurredOn === "2026-11-17").length, 1);
  assert.equal(news.filter((row) => row.city === "Austin" && row.occurredOn === "2026-11-27").length, 1);
  assert.equal(news.filter((row) => row.roadwayType === "Oneawa Street").length, 1);
  assert.equal(news.filter((row) => row.roadwayType === "Loyola Lane").length, 1);

  const ids = new Set(news.map((row) => row.id));
  assert.equal(ids.size, news.length);
  const prepared = prepareImports(root);
  for (const row of [kailua, austin]) {
    assert.ok(
      prepared.news.some((item) => item.id === row.id),
      row.id,
    );
  }
});

test("Nov 30 2026 desk sweep publishes confirmed crashes and queues the incomplete ones", () => {
  const news = JSON.parse(readFileSync(join(root, "data/crash-imports/news.json"), "utf8"));
  const byId = new Map(news.map((row) => [row.id, row]));

  const portRichey = byId.get("news-3b09c8f6f1ff1bf7");
  assert.equal(portRichey.reviewStatus, "published");
  assert.equal(portRichey.verified, true);
  assert.equal(portRichey.ingestSource, "news");
  assert.equal(portRichey.datePrecision, "day");
  assert.equal(portRichey.outcome, "killed");
  assert.equal(portRichey.severity, "critical");
  assert.equal(portRichey.fatalities, 1);
  assert.equal(portRichey.injured, 0);
  assert.equal(portRichey.victimName, null);
  assert.equal(portRichey.victimAgeBand, "50\u201359");
  assert.equal(portRichey.driverStatus, "fled");
  assert.equal(portRichey.vehicleType, "pickup");
  assert.equal(portRichey.crashType, "hit-and-run");
  assert.equal(portRichey.roadwayType, "Seven Springs Boulevard");
  assert.equal(portRichey.lighting, "dark");
  assert.equal(portRichey.city, "New Port Richey");
  assert.equal(portRichey.stateCode, "FL");
  assert.equal(portRichey.region, "South");
  assert.equal(portRichey.country, "United States");
  assert.equal(portRichey.occurredOn, "2026-11-28");
  assert.equal(portRichey.locationPrecision, "town");
  assert.equal(portRichey.latitude, 28.20138);
  assert.equal(portRichey.longitude, -82.69546);
  assert.match(portRichey.summary, /9:50 p\.m\./);
  assert.match(portRichey.summary, /59-year-old/);
  assert.match(portRichey.summary, /San Jose Loop/);
  assert.match(portRichey.summary, /not released/);
  assert.match(portRichey.context, /WTSP/);
  assert.match(portRichey.context, /Census Bureau/);
  assert.match(portRichey.context, /not a surveyed crash coordinate/);
  assert.equal(portRichey.sourceName, "FOX 13 Tampa Bay");
  assert.equal(
    portRichey.sourceUrl,
    "https://www.fox13news.com/news/pasco-county-hit-and-run-fhp-search-pickup-truck-bicyclist-killed",
  );

  const hilo = byId.get("news-3ce91cd51b8d3f38");
  assert.equal(hilo.reviewStatus, "published");
  assert.equal(hilo.verified, true);
  assert.equal(hilo.outcome, "killed");
  assert.equal(hilo.severity, "critical");
  assert.equal(hilo.fatalities, 1);
  assert.equal(hilo.injured, 0);
  assert.equal(hilo.victimName, "Brandan Campbell");
  assert.equal(hilo.victimAgeBand, "40\u201349");
  assert.equal(hilo.driverStatus, "charged");
  assert.equal(hilo.vehicleType, "pickup");
  assert.equal(hilo.crashType, "hit-and-run");
  assert.equal(hilo.roadwayType, "Kilauea Avenue");
  assert.equal(hilo.lighting, "dark");
  assert.equal(hilo.policeReportId, "26-100106");
  assert.equal(hilo.city, "Hilo");
  assert.equal(hilo.stateCode, "HI");
  assert.equal(hilo.region, "West");
  assert.equal(hilo.occurredOn, "2026-11-28");
  assert.equal(hilo.latitude, 19.72072);
  assert.equal(hilo.longitude, -155.08384);
  assert.match(hilo.summary, /8 p\.m\./);
  assert.match(hilo.summary, /46-year-old/);
  assert.match(hilo.summary, /Ryson Whitney/);
  assert.match(hilo.summary, /Christmas Parade/);
  assert.match(hilo.context, /Oneawa Street/);
  assert.match(hilo.context, /Census Bureau/);
  assert.equal(hilo.sourceName, "Hawai\u02bbi Police Department");

  const stotts = byId.get("news-257e561751cf13db");
  assert.equal(stotts.reviewStatus, "published");
  assert.equal(stotts.verified, true);
  assert.equal(stotts.outcome, "killed");
  assert.equal(stotts.severity, "critical");
  assert.equal(stotts.fatalities, 1);
  assert.equal(stotts.injured, 0);
  assert.equal(stotts.victimName, null);
  assert.equal(stotts.victimAgeBand, "50\u201359");
  assert.equal(stotts.crashType, "hit-from-behind");
  assert.equal(stotts.vehicleType, "minivan");
  assert.equal(stotts.helmet, "no");
  assert.equal(stotts.driverStatus, "unknown");
  assert.equal(stotts.policeReportId, "260501711");
  assert.equal(stotts.roadwayType, "Highway 97");
  assert.equal(stotts.city, "Stotts City");
  assert.equal(stotts.stateCode, "MO");
  assert.equal(stotts.region, "Midwest");
  assert.equal(stotts.occurredOn, "2026-11-27");
  assert.equal(stotts.latitude, 37.12133);
  assert.equal(stotts.longitude, -93.94894);
  assert.match(stotts.summary, /10:59 p\.m\./);
  assert.match(stotts.summary, /56-year-old/);
  assert.match(stotts.summary, /not released/);
  assert.match(stotts.context, /37\.1213305/);
  assert.equal(stotts.sourceName, "KTTN");

  const chattanooga = byId.get("news-366b3d85a09c1ac4");
  assert.equal(chattanooga.reviewStatus, "published");
  assert.equal(chattanooga.verified, true);
  assert.equal(chattanooga.outcome, "killed");
  assert.equal(chattanooga.severity, "critical");
  assert.equal(chattanooga.fatalities, 1);
  assert.equal(chattanooga.injured, 1);
  assert.equal(chattanooga.victimName, "Britteny Lopopolo");
  assert.equal(chattanooga.victimAgeBand, "30\u201339");
  assert.equal(chattanooga.crashType, "hit-and-run");
  assert.equal(chattanooga.driverStatus, "fled");
  assert.equal(chattanooga.vehicleType, "pickup");
  assert.equal(chattanooga.roadwayType, "Hooker Road");
  assert.equal(chattanooga.city, "Chattanooga");
  assert.equal(chattanooga.stateCode, "TN");
  assert.equal(chattanooga.region, "South");
  assert.equal(chattanooga.occurredOn, "2026-11-27");
  assert.equal(chattanooga.latitude, 34.99023);
  assert.equal(chattanooga.longitude, -85.30118);
  assert.match(chattanooga.summary, /Daniel Zimmerman/);
  assert.match(chattanooga.summary, /6 p\.m\./);
  assert.match(chattanooga.summary, /1100 block/);
  assert.match(chattanooga.context, /Brittney/);
  assert.match(chattanooga.context, /NewsChannel 9/);
  assert.equal(chattanooga.sourceName, "Chattanooga Times Free Press");

  const palm = byId.get("news-e9f7934c302d525b");
  assert.equal(palm.reviewStatus, "published");
  assert.equal(palm.verified, true);
  assert.equal(palm.outcome, "serious_injury");
  assert.equal(palm.severity, "high");
  assert.equal(palm.fatalities, 0);
  assert.equal(palm.injured, 1);
  assert.equal(palm.victimName, null);
  assert.equal(palm.victimAgeBand, null);
  assert.equal(palm.vehicleType, null);
  assert.equal(palm.roadwayType, "Lake Worth Road");
  assert.equal(palm.city, "Palm Springs");
  assert.equal(palm.stateCode, "FL");
  assert.equal(palm.region, "South");
  assert.equal(palm.occurredOn, "2026-11-27");
  assert.equal(palm.lighting, "dark");
  assert.equal(palm.latitude, 26.61778);
  assert.equal(palm.longitude, -80.09722);
  assert.match(palm.summary, /7:28 p\.m\./);
  assert.match(palm.summary, /juvenile/);
  assert.match(palm.summary, /Mazda/);
  assert.match(palm.context, /Nov\. 27/);
  assert.equal(palm.sourceName, "CBS12");

  const wausau = byId.get("news-280120d9d90d0ee8");
  assert.ok(news[5].occurredOn >= wausau.occurredOn);
  assert.equal(wausau.reviewStatus, "published");
  assert.equal(wausau.verified, true);
  assert.equal(wausau.outcome, "serious_injury");
  assert.equal(wausau.city, "Wausau");
  assert.equal(wausau.stateCode, "WI");
  assert.equal(wausau.occurredOn, "2026-11-28");
  assert.equal(wausau.roadwayType, "Grand Avenue");
  assert.equal(wausau.vehicleType, "car");
  assert.equal(wausau.lighting, "daylight");
  assert.match(wausau.context, /right leg/);
  assert.match(wausau.summary, /Henrietta/);
  assert.match(wausau.summary, /3 p\.m\./);
  assert.equal(wausau.sourceName, "WSAW");

  const taylor = byId.get("news-7d2e32733e71873c");
  assert.equal(taylor.reviewStatus, "published");
  assert.equal(taylor.verified, true);
  assert.equal(taylor.outcome, "killed");
  assert.equal(taylor.victimName, "David Varner");
  assert.equal(taylor.victimAgeBand, "10\u201319");
  assert.equal(taylor.city, "Taylor");
  assert.equal(taylor.stateCode, "MI");
  assert.equal(taylor.occurredOn, "2026-11-28");
  assert.equal(taylor.roadwayType, "Telegraph Road");
  assert.equal(taylor.latitude, 42.24689);
  assert.equal(taylor.longitude, -83.27);
  assert.match(taylor.context, /Telegraph Road/);
  assert.match(taylor.summary, /Sheetz/);
  assert.equal(taylor.sourceName, "FOX 2 Detroit");

  const dewitt = byId.get("news-84e949c3fef917da");
  assert.equal(dewitt.reviewStatus, "pending");
  assert.equal(dewitt.verified, false);
  assert.equal(dewitt.outcome, "serious_injury");
  assert.equal(dewitt.severity, "critical");
  assert.equal(dewitt.vehicleType, null);
  assert.equal(dewitt.helmet, "no");
  assert.equal(dewitt.city, "DeWitt");
  assert.equal(dewitt.stateCode, "NY");
  assert.equal(dewitt.region, "Northeast");
  assert.equal(dewitt.occurredOn, "2026-11-28");
  assert.match(dewitt.context, /no motor vehicle/i);
  assert.match(dewitt.summary, /Lectric/);
  assert.equal(dewitt.sourceName, "Syracuse.com");

  const austin = byId.get("news-699bad716432f009");
  assert.equal(austin.reviewStatus, "published");
  assert.equal(austin.occurredOn, "2026-11-27");
  assert.match(austin.summary, /driving under the influence/);
  assert.match(austin.context, /FOX 7/);
  assert.match(austin.context, /11:55 p\.m\. Friday/);

  const ormond = byId.get("news-a84ee5d9337040f5");
  assert.equal(ormond.city, "Ormond Beach");
  assert.equal(ormond.occurredOn, "2026-11-20");
  assert.equal(ormond.reviewStatus, "published");

  const publishedRows = [portRichey, hilo, stotts, chattanooga, palm];
  assert.equal(publishedRows.filter((row) => row.outcome === "killed").length, 4);
  assert.equal(publishedRows.filter((row) => row.outcome === "serious_injury").length, 1);
  assert.ok(publishedRows.every((row) => row.verified === true && row.reviewStatus === "published"));
  assert.ok(publishedRows.every((row) => row.ingestSource === "news" && row.datePrecision === "day"));
  assert.equal(news.filter((row) => row.city === "New Port Richey").length, 2);
  assert.equal(news.filter((row) => row.city === "Hilo").length, 1);
  assert.equal(news.filter((row) => row.city === "Stotts City").length, 1);
  assert.equal(news.filter((row) => row.city === "Chattanooga").length, 1);
  assert.equal(news.filter((row) => row.city === "Palm Springs" && row.stateCode === "FL").length, 1);
  assert.equal(news.filter((row) => row.city === "Wausau").length, 1);
  assert.equal(news.filter((row) => row.victimName === "David Varner").length, 1);
  assert.equal(news.filter((row) => row.city === "DeWitt").length, 1);
  assert.equal(news.filter((row) => row.victimName === "Britteny Lopopolo").length, 1);
  assert.equal(news.filter((row) => row.city === "Kailua" && row.occurredOn === "2026-11-28").length, 1);
  assert.equal(news.filter((row) => row.city === "Austin" && row.occurredOn === "2026-11-27").length, 1);
  assert.equal(news.filter((row) => row.city === "Ormond Beach").length, 1);
  assert.equal(news.filter((row) => row.city === "New Orleans" && row.occurredOn === "2026-11-27").length, 1);

  const ids = new Set(news.map((row) => row.id));
  assert.equal(ids.size, news.length);
  const prepared = prepareImports(root);
  for (const row of [...publishedRows, wausau, taylor, dewitt]) {
    assert.ok(
      prepared.news.some((item) => item.id === row.id),
      row.id,
    );
  }
});

test("Dec 1 2026 desk sweep publishes the Jacksonville and Memphis deaths and the Taylor street", () => {
  const news = JSON.parse(readFileSync(join(root, "data/crash-imports/news.json"), "utf8"));
  const byId = new Map(news.map((row) => [row.id, row]));

  const jacksonville = byId.get("news-6bcc733ecc6ac747");
  assert.equal(jacksonville.reviewStatus, "published");
  assert.equal(jacksonville.verified, true);
  assert.equal(jacksonville.ingestSource, "news");
  assert.equal(jacksonville.datePrecision, "day");
  assert.equal(jacksonville.outcome, "killed");
  assert.equal(jacksonville.severity, "critical");
  assert.equal(jacksonville.fatalities, 1);
  assert.equal(jacksonville.injured, 0);
  assert.equal(jacksonville.victimName, null);
  assert.equal(jacksonville.victimAgeBand, "50\u201359");
  assert.equal(jacksonville.driverStatus, "at_scene");
  assert.equal(jacksonville.vehicleType, "SUV");
  assert.equal(jacksonville.crashType, "intersection");
  assert.equal(jacksonville.roadwayType, "Normandy Boulevard");
  assert.equal(jacksonville.lighting, "daylight");
  assert.equal(jacksonville.helmet, "no");
  assert.equal(jacksonville.city, "Jacksonville");
  assert.equal(jacksonville.stateCode, "FL");
  assert.equal(jacksonville.region, "South");
  assert.equal(jacksonville.country, "United States");
  assert.equal(jacksonville.occurredOn, "2026-11-30");
  assert.equal(jacksonville.latitude, null);
  assert.equal(jacksonville.longitude, null);
  assert.match(jacksonville.summary, /9:13 a\.m\./);
  assert.match(jacksonville.summary, /54-year-old/);
  assert.match(jacksonville.summary, /Lamplighter Drive/);
  assert.match(jacksonville.summary, /not released/);
  assert.match(jacksonville.summary, /Toyota/);
  assert.match(jacksonville.context, /News4JAX/);
  assert.match(jacksonville.context, /Lamplighter Lane/);
  assert.match(jacksonville.context, /Census Bureau/);
  assert.match(jacksonville.context, /Shindler Drive/);
  assert.equal(jacksonville.sourceName, "Action News Jax");
  assert.equal(
    jacksonville.sourceUrl,
    "https://www.actionnewsjax.com/news/local/fhp-bicyclist-killed-when-suv-runs-red-light-intersection-normandy-blvd-lamplighter-dr/673Z3SU6PFECPKNXZ3EGYUUWWU/",
  );

  const memphis = byId.get("news-922d0d3b24211b7f");
  assert.equal(memphis.reviewStatus, "published");
  assert.equal(memphis.verified, true);
  assert.equal(memphis.ingestSource, "news");
  assert.equal(memphis.datePrecision, "day");
  assert.equal(memphis.outcome, "killed");
  assert.equal(memphis.severity, "critical");
  assert.equal(memphis.fatalities, 1);
  assert.equal(memphis.injured, 0);
  assert.equal(memphis.victimName, "Gabriel Lopez");
  assert.equal(memphis.victimAgeBand, null);
  assert.equal(memphis.driverStatus, "charged");
  assert.equal(memphis.vehicleType, "car");
  assert.equal(memphis.crashType, "hit-and-run");
  assert.equal(memphis.roadwayType, "Third Street");
  assert.equal(memphis.lighting, "daylight");
  assert.equal(memphis.city, "Memphis");
  assert.equal(memphis.stateCode, "TN");
  assert.equal(memphis.region, "South");
  assert.equal(memphis.country, "United States");
  assert.equal(memphis.occurredOn, "2026-11-30");
  assert.equal(memphis.latitude, null);
  assert.match(memphis.summary, /7:20 a\.m\./);
  assert.match(memphis.summary, /John M\. Jackson/);
  assert.match(memphis.summary, /Regional One/);
  assert.match(memphis.context, /Nov\. 30/);
  assert.match(memphis.context, /no pin/);
  assert.equal(memphis.sourceName, "FOX13 Memphis");
  assert.equal(
    memphis.sourceUrl,
    "https://www.fox13memphis.com/news/man-charged-after-leaving-scene-of-deadly-crash-into-bicyclist-court-docs-show/article_5c83d674-7df8-4275-ad6e-d14d067d5d9c.html",
  );

  const taylor = byId.get("news-7d2e32733e71873c");
  assert.equal(taylor.reviewStatus, "published");
  assert.equal(taylor.verified, true);
  assert.equal(taylor.outcome, "killed");
  assert.equal(taylor.fatalities, 1);
  assert.equal(taylor.injured, 0);
  assert.equal(taylor.victimName, "David Varner");
  assert.equal(taylor.driverStatus, "at_scene");
  assert.equal(taylor.helmet, "worn");
  assert.equal(taylor.roadwayType, "Telegraph Road");
  assert.equal(taylor.locationPrecision, "town");
  assert.equal(taylor.latitude, 42.24689);
  assert.equal(taylor.longitude, -83.27);
  assert.equal(taylor.occurredOn, "2026-11-28");
  assert.match(taylor.summary, /Charnick Street/);
  assert.match(taylor.summary, /72-year-old/);
  assert.match(taylor.context, /Chernick/);
  assert.match(taylor.context, /Census Bureau/);
  assert.match(taylor.context, /not a surveyed crash coordinate/);

  const cary = byId.get("news-08a96be70bbd27ac");
  assert.equal(news.find((row) => row.occurredOn === "2026-11-30").id, cary.id);
  assert.equal(cary.reviewStatus, "pending");
  assert.equal(cary.verified, false);
  assert.equal(cary.outcome, "serious_injury");
  assert.equal(cary.severity, "high");
  assert.equal(cary.fatalities, 0);
  assert.equal(cary.injured, 1);
  assert.equal(cary.victimName, null);
  assert.equal(cary.vehicleType, "sedan");
  assert.equal(cary.roadwayType, "Sheldon Drive");
  assert.equal(cary.city, "Cary");
  assert.equal(cary.stateCode, "NC");
  assert.equal(cary.region, "South");
  assert.equal(cary.occurredOn, "2026-11-30");
  assert.equal(cary.latitude, null);
  assert.match(cary.context, /Pending because/);
  assert.match(cary.context, /electric motorcycle/i);
  assert.match(cary.summary, /e-bike/);
  assert.equal(cary.sourceName, "WRAL");

  const austin = byId.get("news-699bad716432f009");
  assert.equal(austin.reviewStatus, "published");
  assert.equal(austin.occurredOn, "2026-11-27");
  assert.equal(austin.victimName, null);
  assert.equal(austin.policeReportId, "26-3311377");
  assert.match(austin.summary, /Garcia de Alba/);
  assert.match(austin.summary, /11:55 p\.m\./);
  assert.match(austin.context, /three children/);

  const newOrleans = byId.get("news-a16945c5a40928cb");
  assert.equal(newOrleans.reviewStatus, "pending");
  assert.match(newOrleans.context, /wheelchair/);
  assert.match(newOrleans.context, /WDSU's story updated Nov\. 29/);

  const publishedRows = [jacksonville, memphis, taylor];
  assert.equal(publishedRows.filter((row) => row.outcome === "killed").length, 3);
  assert.equal(publishedRows.filter((row) => row.reviewStatus === "published" && row.verified === true).length, 3);
  assert.equal(news.filter((row) => row.city === "Jacksonville" && row.occurredOn === "2026-11-30").length, 1);
  assert.equal(news.filter((row) => row.city === "Memphis").length, 2);
  assert.equal(news.filter((row) => row.victimName === "Gabriel Lopez").length, 1);
  assert.equal(news.filter((row) => row.city === "Cary" && row.stateCode === "NC").length, 1);
  assert.equal(news.filter((row) => row.city === "New Port Richey").length, 2);
  assert.equal(news.filter((row) => row.city === "Hilo").length, 1);
  assert.equal(news.filter((row) => row.city === "Chattanooga").length, 1);
  assert.equal(news.filter((row) => row.victimName === "Britteny Lopopolo").length, 1);
  assert.equal(news.filter((row) => row.city === "New Orleans" && row.occurredOn === "2026-11-27").length, 1);
  assert.equal(news.filter((row) => row.city === "Austin" && row.occurredOn === "2026-11-27").length, 1);
  assert.equal(news.filter((row) => row.city === "Wallingford").length, 1);

  const ids = new Set(news.map((row) => row.id));
  assert.equal(ids.size, news.length);
  const prepared = prepareImports(root);
  for (const row of [jacksonville, memphis, taylor, cary]) {
    assert.ok(
      prepared.news.some((item) => item.id === row.id),
      row.id,
    );
  }
});

test("Dec 2 2026 desk sweep publishes the new bicycle crashes and queues the Jersey City sideswipe", () => {
  const news = JSON.parse(readFileSync(join(root, "data/crash-imports/news.json"), "utf8"));
  const byId = new Map(news.map((row) => [row.id, row]));

  const martin = byId.get("news-4b90738e5d24ca3e");
  assert.equal(martin.reviewStatus, "published");
  assert.equal(martin.verified, true);
  assert.equal(martin.ingestSource, "news");
  assert.equal(martin.datePrecision, "day");
  assert.equal(martin.outcome, "killed");
  assert.equal(martin.severity, "critical");
  assert.equal(martin.fatalities, 1);
  assert.equal(martin.injured, 0);
  assert.equal(martin.victimName, "Archie Norman Barber");
  assert.equal(martin.victimAgeBand, "50\u201359");
  assert.equal(martin.driverStatus, "at_scene");
  assert.equal(martin.vehicleType, "Jeep SUV");
  assert.equal(martin.crashType, "intersection");
  assert.equal(martin.roadwayType, "N.C. 125");
  assert.equal(martin.lighting, "daylight");
  assert.equal(martin.city, "Martin County");
  assert.equal(martin.stateCode, "NC");
  assert.equal(martin.region, "South");
  assert.equal(martin.occurredOn, "2026-11-30");
  assert.equal(martin.latitude, null);
  assert.equal(martin.longitude, null);
  assert.match(martin.summary, /3:59 p\.m\./);
  assert.match(martin.summary, /56/);
  assert.match(martin.summary, /McCaskey Road/);
  assert.match(martin.context, /no pin/);
  assert.match(martin.context, /Williamston/);
  assert.equal(martin.sourceName, "WCTI");

  const tampa = byId.get("news-b445f918da88de08");
  assert.equal(tampa.reviewStatus, "published");
  assert.equal(tampa.verified, true);
  assert.equal(tampa.outcome, "killed");
  assert.equal(tampa.fatalities, 1);
  assert.equal(tampa.victimName, null);
  assert.equal(tampa.victimAgeBand, "40\u201349");
  assert.equal(tampa.driverStatus, "at_scene");
  assert.equal(tampa.vehicleType, "Kia Rio");
  assert.equal(tampa.crashType, "intersection");
  assert.equal(tampa.roadwayType, "Adamo Drive");
  assert.equal(tampa.lighting, "dark");
  assert.equal(tampa.city, "Tampa");
  assert.equal(tampa.stateCode, "FL");
  assert.equal(tampa.occurredOn, "2026-11-30");
  assert.equal(tampa.latitude, 27.9521);
  assert.equal(tampa.longitude, -82.40167);
  assert.equal(tampa.locationPrecision, "town");
  assert.match(tampa.summary, /9:20 p\.m\./);
  assert.match(tampa.summary, /not released/);
  assert.match(tampa.context, /Census Bureau/);
  assert.equal(tampa.sourceName, "Tampa Police Department");

  const sarasota = byId.get("news-f72d986fdc31bdb5");
  assert.equal(sarasota.reviewStatus, "published");
  assert.equal(sarasota.verified, true);
  assert.equal(sarasota.outcome, "killed");
  assert.equal(sarasota.fatalities, 1);
  assert.equal(sarasota.victimName, null);
  assert.equal(sarasota.victimAgeBand, "70\u201379");
  assert.equal(sarasota.driverStatus, "at_scene");
  assert.equal(sarasota.vehicleType, null);
  assert.equal(sarasota.roadwayType, "Fruitville Road");
  assert.equal(sarasota.lighting, "dusk");
  assert.equal(sarasota.city, "Sarasota");
  assert.equal(sarasota.occurredOn, "2026-11-30");
  assert.equal(sarasota.latitude, 27.33747);
  assert.equal(sarasota.longitude, -82.49739);
  assert.match(sarasota.summary, /74-year-old/);
  assert.match(sarasota.summary, /electric bicycle/);
  assert.match(sarasota.summary, /Beneva Road/);
  assert.match(sarasota.context, /Brink Avenue/);
  assert.equal(sarasota.sourceName, "WTSP");

  const lexington = byId.get("news-14d28686f3a1db67");
  assert.ok(news[5].occurredOn >= lexington.occurredOn);
  assert.equal(lexington.reviewStatus, "published");
  assert.equal(lexington.verified, true);
  assert.equal(lexington.outcome, "serious_injury");
  assert.equal(lexington.severity, "high");
  assert.equal(lexington.fatalities, 0);
  assert.equal(lexington.injured, 1);
  assert.equal(lexington.victimName, null);
  assert.equal(lexington.crashType, "intersection");
  assert.equal(lexington.roadwayType, "South Essex Drive");
  assert.equal(lexington.lighting, "dusk");
  assert.equal(lexington.city, "Lexington Park");
  assert.equal(lexington.stateCode, "MD");
  assert.equal(lexington.occurredOn, "2026-12-01");
  assert.equal(lexington.latitude, 38.25905);
  assert.equal(lexington.longitude, -76.46044);
  assert.match(lexington.summary, /5:05 p\.m\./);
  assert.match(lexington.summary, /head injury/);
  assert.equal(lexington.sourceName, "The BayNet");

  const stamford = byId.get("news-e4ab6a5bf59d7ab3");
  assert.equal(stamford.reviewStatus, "published");
  assert.equal(stamford.verified, true);
  assert.equal(stamford.outcome, "serious_injury");
  assert.equal(stamford.severity, "critical");
  assert.equal(stamford.fatalities, 0);
  assert.equal(stamford.injured, 1);
  assert.equal(stamford.victimName, "Josh Boxer");
  assert.equal(stamford.victimAgeBand, "30\u201339");
  assert.equal(stamford.driverStatus, "charged");
  assert.equal(stamford.vehicleType, "Volkswagen Passat");
  assert.equal(stamford.crashType, "left-cross");
  assert.equal(stamford.roadwayType, "East Main Street");
  assert.equal(stamford.lighting, "dark");
  assert.equal(stamford.city, "Stamford");
  assert.equal(stamford.stateCode, "CT");
  assert.equal(stamford.region, "Northeast");
  assert.equal(stamford.occurredOn, "2026-12-01");
  assert.equal(stamford.latitude, 41.05631);
  assert.equal(stamford.longitude, -73.51974);
  assert.match(stamford.summary, /11:09 p\.m\./);
  assert.match(stamford.summary, /Melissa Leon/);
  assert.match(stamford.summary, /Josh Boxer/);
  assert.equal(stamford.sourceName, "WFSB");

  const wekiva = byId.get("news-943083dcd85b9a8c");
  assert.equal(wekiva.reviewStatus, "published");
  assert.equal(wekiva.verified, true);
  assert.equal(wekiva.outcome, "killed");
  assert.equal(wekiva.fatalities, 1);
  assert.equal(wekiva.injured, 0);
  assert.equal(wekiva.victimName, "Anthony Tremont");
  assert.equal(wekiva.severity, "critical");
  assert.equal(wekiva.victimAgeBand, "10\u201319");
  assert.equal(wekiva.driverStatus, "at_scene");
  assert.equal(wekiva.vehicleType, "Hummer pickup");
  assert.equal(wekiva.roadwayType, "Wekiva Springs Road");
  assert.equal(wekiva.lighting, "daylight");
  assert.equal(wekiva.city, "Longwood");
  assert.equal(wekiva.stateCode, "FL");
  assert.equal(wekiva.occurredOn, "2026-11-30");
  assert.equal(wekiva.latitude, null);
  assert.match(wekiva.summary, /10-year-old/);
  assert.match(wekiva.summary, /bicycle/);
  assert.match(wekiva.context, /Seminole County/);
  assert.match(wekiva.context, /no pin/);
  assert.equal(wekiva.sourceName, "WFTV");

  const palmer = byId.get("news-304e479dc9d8ed78");
  assert.equal(palmer.reviewStatus, "published");
  assert.equal(palmer.verified, true);
  assert.equal(palmer.outcome, "serious_injury");
  assert.equal(palmer.severity, "critical");
  assert.equal(palmer.vehicleType, "car");
  assert.equal(palmer.roadwayType, "William Penn Highway");
  assert.equal(palmer.city, "Palmer Township");
  assert.equal(palmer.stateCode, "PA");
  assert.equal(palmer.occurredOn, "2026-11-28");
  assert.equal(palmer.latitude, null);
  assert.match(palmer.summary, /e-bike/);
  assert.match(palmer.context, /critically injured/);
  assert.equal(palmer.sourceName, "lehighvalleylive");

  const santa = byId.get("news-1f81ed89ba70b967");
  assert.equal(santa.reviewStatus, "published");
  assert.equal(santa.verified, true);
  assert.equal(santa.outcome, "serious_injury");
  assert.equal(santa.severity, "high");
  assert.equal(santa.driverStatus, "fled");
  assert.equal(santa.crashType, "left-cross");
  assert.equal(santa.vehicleType, "pickup");
  assert.equal(santa.roadwayType, "Jennings Avenue");
  assert.equal(santa.city, "Santa Rosa");
  assert.equal(santa.stateCode, "CA");
  assert.equal(santa.occurredOn, "2026-10-29");
  assert.equal(santa.latitude, 38.45126);
  assert.equal(santa.longitude, -122.73815);
  assert.match(santa.summary, /minor/);
  assert.match(santa.summary, /7 p\.m\./);
  assert.equal(santa.sourceName, "The Press Democrat");

  const tavares = byId.get("news-4254e993893edb53");
  assert.equal(tavares.reviewStatus, "published");
  assert.equal(tavares.verified, true);
  assert.equal(tavares.outcome, "killed");
  assert.equal(tavares.fatalities, 1);
  assert.equal(tavares.victimName, "Frank Carrasquillo");
  assert.equal(tavares.victimAgeBand, "40\u201349");
  assert.equal(tavares.driverStatus, "charged");
  assert.equal(tavares.vehicleType, "Honda Odyssey");
  assert.equal(tavares.crashType, "hit-and-run");
  assert.equal(tavares.roadwayType, "East Alfred Street");
  assert.equal(tavares.city, "Tavares");
  assert.equal(tavares.occurredOn, "2025-07-13");
  assert.equal(tavares.latitude, 28.80399);
  assert.equal(tavares.longitude, -81.7218);
  assert.match(tavares.summary, /Tyler Nathan Watters/);
  assert.match(tavares.context, /Carasquillo/);
  assert.equal(tavares.sourceName, "Inside Lake");

  const jersey = byId.get("news-d88ad630eab663ad");
  assert.equal(jersey.reviewStatus, "pending");
  assert.equal(jersey.verified, false);
  assert.equal(jersey.outcome, "killed");
  assert.equal(jersey.victimName, null);
  assert.equal(jersey.victimAgeBand, "60\u201369");
  assert.equal(jersey.city, "Jersey City");
  assert.equal(jersey.stateCode, "NJ");
  assert.equal(jersey.occurredOn, "2026-11-25");
  assert.equal(jersey.roadwayType, "Garfield Avenue");
  assert.equal(jersey.latitude, 40.69413);
  assert.equal(jersey.longitude, -74.08821);
  assert.match(jersey.context, /Pending because/);
  assert.match(jersey.context, /moving/);
  assert.equal(jersey.sourceName, "NJ.com");

  const kailua = byId.get("news-c4999c857b0795e7");
  assert.equal(kailua.victimName, "Lyndon Gaines");
  assert.equal(kailua.reviewStatus, "published");
  assert.equal(kailua.city, "Kailua");
  assert.equal(kailua.occurredOn, "2026-11-28");
  assert.match(kailua.context, /Kalaheo/);
  assert.match(kailua.context, /e-motorcycle/);

  const memphis = byId.get("news-922d0d3b24211b7f");
  assert.match(memphis.summary, /off-duty/);
  assert.match(memphis.summary, /6:31 a\.m\./);
  assert.match(memphis.context, /Chevrolet Tahoe/);

  const publishedRows = [martin, tampa, sarasota, lexington, stamford, wekiva, palmer, santa, tavares];
  assert.equal(publishedRows.filter((row) => row.outcome === "killed").length, 5);
  assert.equal(publishedRows.filter((row) => row.outcome === "serious_injury").length, 4);
  assert.ok(publishedRows.every((row) => row.verified === true && row.reviewStatus === "published"));
  assert.equal(news.filter((row) => row.victimName === "Archie Norman Barber").length, 1);
  assert.equal(news.filter((row) => row.city === "Tampa" && row.occurredOn === "2026-11-30").length, 1);
  assert.equal(news.filter((row) => row.city === "Sarasota" && row.occurredOn === "2026-11-30").length, 1);
  assert.equal(news.filter((row) => row.city === "Sarasota" && row.roadwayType === "Fruitville Road").length, 4);
  assert.equal(news.filter((row) => row.city === "New Port Richey").length, 2);
  assert.equal(news.filter((row) => row.city === "St. Petersburg").length, 2);
  assert.equal(byId.get("news-9251fd3b610e8431").victimName, "Raymond Kennedy");
  assert.equal(news.filter((row) => row.victimName === "Lyndon Gaines").length, 1);
  assert.equal(news.filter((row) => row.city === "Kailua" && row.occurredOn === "2026-11-28").length, 1);
  assert.equal(news.filter((row) => row.city === "Jersey City").length, 3);

  const ids = new Set(news.map((row) => row.id));
  assert.equal(ids.size, news.length);
  const prepared = prepareImports(root);
  for (const row of [...publishedRows, jersey]) {
    assert.ok(
      prepared.news.some((item) => item.id === row.id),
      row.id,
    );
  }
});

test("Dec 3 2026 desk sweep publishes the new bicycle crashes and records the Hilo death", () => {
  const news = JSON.parse(readFileSync(join(root, "data/crash-imports/news.json"), "utf8"));
  const byId = new Map(news.map((row) => [row.id, row]));

  const cocoa = byId.get("news-c22bc490161691dd");
  assert.equal(cocoa.reviewStatus, "published");
  assert.equal(cocoa.verified, true);
  assert.equal(cocoa.ingestSource, "news");
  assert.equal(cocoa.datePrecision, "day");
  assert.equal(cocoa.outcome, "killed");
  assert.equal(cocoa.severity, "critical");
  assert.equal(cocoa.fatalities, 1);
  assert.equal(cocoa.injured, 0);
  assert.equal(cocoa.victimName, null);
  assert.equal(cocoa.victimAgeBand, "30\u201339");
  assert.equal(cocoa.driverStatus, "at_scene");
  assert.equal(cocoa.vehicleType, "Ford Flex");
  assert.equal(cocoa.crashType, "other");
  assert.equal(cocoa.roadwayType, "U.S. Highway 1");
  assert.equal(cocoa.lighting, "dark");
  assert.equal(cocoa.city, "Cocoa");
  assert.equal(cocoa.stateCode, "FL");
  assert.equal(cocoa.region, "South");
  assert.equal(cocoa.occurredOn, "2026-12-02");
  assert.equal(cocoa.latitude, null);
  assert.equal(cocoa.longitude, null);
  assert.match(cocoa.summary, /7:07 p\.m\./);
  assert.match(cocoa.summary, /35-year-old/);
  assert.match(cocoa.summary, /MacArthur Circle/);
  assert.match(cocoa.summary, /not released/);
  assert.match(cocoa.context, /no pin/);
  assert.match(cocoa.context, /Marc Arthur/);
  assert.equal(cocoa.sourceName, "Space Coast Daily");

  const phoenix = byId.get("news-1bc22eeccc5fd89b");
  assert.equal(phoenix.reviewStatus, "published");
  assert.equal(phoenix.verified, true);
  assert.equal(phoenix.outcome, "killed");
  assert.equal(phoenix.fatalities, 1);
  assert.equal(phoenix.victimName, "Victor Zuniga Garcia");
  assert.equal(phoenix.victimAgeBand, "50\u201359");
  assert.equal(phoenix.driverStatus, "unknown");
  assert.equal(phoenix.vehicleType, "pickup");
  assert.equal(phoenix.roadwayType, "Southern Avenue");
  assert.equal(phoenix.lighting, "daylight");
  assert.equal(phoenix.city, "Phoenix");
  assert.equal(phoenix.stateCode, "AZ");
  assert.equal(phoenix.region, "West");
  assert.equal(phoenix.occurredOn, "2026-11-26");
  assert.equal(phoenix.latitude, 33.39212);
  assert.equal(phoenix.longitude, -112.13359);
  assert.equal(phoenix.locationPrecision, "town");
  assert.match(phoenix.summary, /11 a\.m\./);
  assert.match(phoenix.summary, /Nov\. 29/);
  assert.match(phoenix.context, /Census Bureau/);
  assert.equal(phoenix.sourceName, "KTAR");

  const poinciana = byId.get("news-0d7d6a0f409925bb");
  assert.ok(news[5].occurredOn >= poinciana.occurredOn);
  assert.equal(poinciana.reviewStatus, "published");
  assert.equal(poinciana.verified, true);
  assert.equal(poinciana.outcome, "serious_injury");
  assert.equal(poinciana.severity, "low");
  assert.equal(poinciana.fatalities, 0);
  assert.equal(poinciana.injured, 1);
  assert.equal(poinciana.victimName, null);
  assert.equal(poinciana.victimAgeBand, "10\u201319");
  assert.equal(poinciana.driverStatus, "at_scene");
  assert.equal(poinciana.vehicleType, "pickup");
  assert.equal(poinciana.crashType, "intersection");
  assert.equal(poinciana.roadwayType, "Falcon Road");
  assert.equal(poinciana.lighting, "dark");
  assert.equal(poinciana.city, "Poinciana");
  assert.equal(poinciana.stateCode, "FL");
  assert.equal(poinciana.occurredOn, "2026-12-02");
  assert.equal(poinciana.latitude, null);
  assert.match(poinciana.summary, /5:55 a\.m\./);
  assert.match(poinciana.summary, /15-year-old/);
  assert.match(poinciana.summary, /electric bicycle/);
  assert.match(poinciana.summary, /Bluebill Court/);
  assert.match(poinciana.context, /not serious/);
  assert.equal(poinciana.sourceName, "WTSP");

  const desMoines = byId.get("news-f4ae4a861a9fd064");
  assert.equal(desMoines.reviewStatus, "published");
  assert.equal(desMoines.verified, true);
  assert.equal(desMoines.outcome, "serious_injury");
  assert.equal(desMoines.severity, "high");
  assert.equal(desMoines.victimName, null);
  assert.equal(desMoines.crashType, "intersection");
  assert.equal(desMoines.roadwayType, "Merle Hay Road");
  assert.equal(desMoines.city, "Des Moines");
  assert.equal(desMoines.stateCode, "IA");
  assert.equal(desMoines.region, "Midwest");
  assert.equal(desMoines.occurredOn, "2026-12-02");
  assert.equal(desMoines.latitude, 41.62495);
  assert.equal(desMoines.longitude, -93.69774);
  assert.match(desMoines.summary, /Ovid Avenue/);
  assert.match(desMoines.summary, /not released/);
  assert.match(desMoines.context, /Census Bureau/);
  assert.equal(desMoines.sourceName, "KCCI");

  const madison = byId.get("news-aeb56cdeb3c2a3e1");
  assert.equal(madison.reviewStatus, "published");
  assert.equal(madison.verified, true);
  assert.equal(madison.outcome, "serious_injury");
  assert.equal(madison.severity, "high");
  assert.equal(madison.victimAgeBand, "50\u201359");
  assert.equal(madison.driverStatus, "unknown");
  assert.equal(madison.vehicleType, "car");
  assert.equal(madison.crashType, "hit-from-behind");
  assert.equal(madison.roadwayType, "Veterans Parkway");
  assert.equal(madison.lighting, "daylight");
  assert.equal(madison.city, "Madison County");
  assert.equal(madison.stateCode, "IA");
  assert.equal(madison.occurredOn, "2026-12-02");
  assert.equal(madison.latitude, null);
  assert.match(madison.summary, /3:40 p\.m\./);
  assert.match(madison.summary, /53-year-old/);
  assert.match(madison.summary, /Grand Prairie Parkway/);
  assert.match(madison.context, /no pin/);
  assert.equal(madison.sourceName, "We Are Iowa");

  const natchez = byId.get("news-9580cb0309da4ae0");
  assert.equal(natchez.reviewStatus, "published");
  assert.equal(natchez.verified, true);
  assert.equal(natchez.outcome, "serious_injury");
  assert.equal(natchez.severity, "high");
  assert.equal(natchez.victimName, null);
  assert.equal(natchez.driverStatus, "charged");
  assert.equal(natchez.crashType, "hit-and-run");
  assert.equal(natchez.roadwayType, "Lower Woodville Road");
  assert.equal(natchez.lighting, "dark");
  assert.equal(natchez.city, "Natchez");
  assert.equal(natchez.stateCode, "MS");
  assert.equal(natchez.occurredOn, "2026-11-24");
  assert.equal(natchez.latitude, 31.50714);
  assert.equal(natchez.longitude, -91.41062);
  assert.match(natchez.summary, /8:21 p\.m\./);
  assert.match(natchez.summary, /Jeremy McKinley Williams/);
  assert.match(natchez.context, /Census Bureau/);
  assert.equal(natchez.sourceName, "WLBT");

  const corpus = byId.get("news-9e5442d1e8bd58e9");
  assert.equal(corpus.reviewStatus, "published");
  assert.equal(corpus.verified, true);
  assert.equal(corpus.outcome, "serious_injury");
  assert.equal(corpus.severity, "moderate");
  assert.equal(corpus.victimName, null);
  assert.equal(corpus.driverStatus, "at_scene");
  assert.equal(corpus.roadwayType, "Saratoga Boulevard");
  assert.equal(corpus.lighting, "daylight");
  assert.equal(corpus.city, "Corpus Christi");
  assert.equal(corpus.stateCode, "TX");
  assert.equal(corpus.occurredOn, "2026-12-02");
  assert.equal(corpus.latitude, null);
  assert.match(corpus.summary, /3 p\.m\./);
  assert.match(corpus.summary, /not life-threatening/);
  assert.match(corpus.summary, /cited/);
  assert.match(corpus.context, /no pin/);
  assert.equal(corpus.sourceName, "KIII");

  const redding = byId.get("news-9ecc26a769324a22");
  assert.equal(redding.reviewStatus, "published");
  assert.equal(redding.verified, true);
  assert.equal(redding.outcome, "serious_injury");
  assert.equal(redding.severity, "critical");
  assert.equal(redding.victimName, null);
  assert.equal(redding.driverStatus, "fled");
  assert.equal(redding.crashType, "hit-and-run");
  assert.equal(redding.roadwayType, "Churn Creek Road");
  assert.equal(redding.lighting, "dark");
  assert.equal(redding.policeReportId, "RPD26-012333");
  assert.equal(redding.city, "Redding");
  assert.equal(redding.stateCode, "CA");
  assert.equal(redding.region, "West");
  assert.equal(redding.occurredOn, "2026-12-01");
  assert.equal(redding.latitude, null);
  assert.match(redding.summary, /8:17 p\.m\./);
  assert.match(redding.summary, /Dana Drive/);
  assert.match(redding.summary, /not released/);
  assert.match(redding.context, /pedestrian/);
  assert.match(redding.context, /no pin/);
  assert.equal(redding.sourceName, "Action News Now");

  const hilo = byId.get("news-3ce91cd51b8d3f38");
  assert.equal(hilo.outcome, "killed");
  assert.equal(hilo.fatalities, 1);
  assert.equal(hilo.injured, 0);
  assert.equal(hilo.victimName, "Brandan Campbell");
  assert.equal(hilo.reviewStatus, "published");
  assert.equal(hilo.city, "Hilo");
  assert.equal(hilo.occurredOn, "2026-11-28");
  assert.match(hilo.summary, /Dec\. 1/);
  assert.match(hilo.summary, /5:28 p\.m\./);
  assert.match(hilo.context, /Brandon/);

  const publishedRows = [cocoa, phoenix, poinciana, desMoines, madison, natchez, corpus, redding];
  assert.equal(publishedRows.filter((row) => row.outcome === "killed").length, 2);
  assert.equal(publishedRows.filter((row) => row.outcome === "serious_injury").length, 6);
  assert.ok(publishedRows.every((row) => row.verified === true && row.reviewStatus === "published"));
  assert.equal(news.filter((row) => row.victimName === "Victor Zuniga Garcia").length, 1);
  assert.equal(news.filter((row) => row.victimName === "Brandan Campbell").length, 1);
  assert.equal(news.filter((row) => row.city === "Cocoa" && row.occurredOn === "2026-12-02").length, 1);
  assert.equal(news.filter((row) => row.city === "Poinciana").length, 1);
  assert.equal(news.filter((row) => row.city === "Des Moines" && row.occurredOn === "2026-12-02").length, 1);
  assert.equal(news.filter((row) => row.city === "Madison County" && row.stateCode === "IA").length, 1);
  assert.equal(news.filter((row) => row.city === "Natchez").length, 1);
  assert.equal(news.filter((row) => row.city === "Corpus Christi" && row.occurredOn === "2026-12-02").length, 1);
  assert.equal(news.filter((row) => row.city === "Redding" && row.occurredOn === "2026-12-01").length, 1);
  assert.equal(news.filter((row) => row.city === "Hilo").length, 1);
  assert.equal(news.filter((row) => row.city === "Hurley").length, 0);
  assert.equal(news.filter((row) => row.victimName === "David Setayesh").length, 0);
  assert.equal(news.filter((row) => row.victimName === "Kayden Schwartz" || row.victimName === "Kayden Lee Schwartz").length, 0);
  assert.equal(news.filter((row) => row.victimName === "Aiden Lutz").length, 0);

  const ids = new Set(news.map((row) => row.id));
  assert.equal(ids.size, news.length);
  const prepared = prepareImports(root);
  for (const row of [...publishedRows, hilo]) {
    assert.ok(
      prepared.news.some((item) => item.id === row.id),
      row.id,
    );
  }
});

test("Dec 4 2026 desk sweep publishes the new bicycle crashes and queues the unconfirmed ones", () => {
  const news = JSON.parse(readFileSync(join(root, "data/crash-imports/news.json"), "utf8"));
  const byId = new Map(news.map((row) => [row.id, row]));

  const stPaul = byId.get("news-8114b8b1a8ee5ce7");
  assert.equal(stPaul.reviewStatus, "published");
  assert.equal(stPaul.verified, true);
  assert.equal(stPaul.ingestSource, "news");
  assert.equal(stPaul.datePrecision, "day");
  assert.equal(stPaul.outcome, "killed");
  assert.equal(stPaul.severity, "critical");
  assert.equal(stPaul.fatalities, 1);
  assert.equal(stPaul.injured, 0);
  assert.equal(stPaul.victimName, null);
  assert.equal(stPaul.victimAgeBand, null);
  assert.equal(stPaul.driverStatus, "at_scene");
  assert.equal(stPaul.vehicleType, "semitrailer");
  assert.equal(stPaul.crashType, "other");
  assert.equal(stPaul.roadwayType, "East Arlington Avenue");
  assert.equal(stPaul.lighting, "daylight");
  assert.equal(stPaul.city, "St. Paul");
  assert.equal(stPaul.stateCode, "MN");
  assert.equal(stPaul.region, "Midwest");
  assert.equal(stPaul.occurredOn, "2026-12-02");
  assert.equal(stPaul.latitude, 44.98451);
  assert.equal(stPaul.longitude, -93.09634);
  assert.equal(stPaul.locationPrecision, "town");
  assert.match(stPaul.summary, /4:18 p\.m\./);
  assert.match(stPaul.summary, /Regions Hospital/);
  assert.match(stPaul.summary, /not released/);
  assert.match(stPaul.context, /semi-truck/);
  assert.match(stPaul.context, /4:15 p\.m\./);
  assert.match(stPaul.context, /Census Bureau/);
  assert.equal(stPaul.sourceName, "KARE 11");

  const tunnel = byId.get("news-2b17c895dc398c93");
  assert.equal(tunnel.reviewStatus, "published");
  assert.equal(tunnel.verified, true);
  assert.equal(tunnel.outcome, "serious_injury");
  assert.equal(tunnel.severity, "low");
  assert.equal(tunnel.fatalities, 0);
  assert.equal(tunnel.injured, 1);
  assert.equal(tunnel.victimName, null);
  assert.equal(tunnel.driverStatus, "unknown");
  assert.equal(tunnel.vehicleType, "EMS vehicle");
  assert.equal(tunnel.roadwayType, "12th Street Tunnel");
  assert.equal(tunnel.lighting, "daylight");
  assert.equal(tunnel.city, "Washington");
  assert.equal(tunnel.stateCode, "DC");
  assert.equal(tunnel.region, "South");
  assert.equal(tunnel.occurredOn, "2026-12-02");
  assert.equal(tunnel.latitude, null);
  assert.equal(tunnel.longitude, null);
  assert.match(tunnel.summary, /9:50 a\.m\./);
  assert.match(tunnel.summary, /non-life-threatening/);
  assert.match(tunnel.summary, /Park Police/);
  assert.match(tunnel.context, /no pin/);
  assert.match(tunnel.context, /serious_injury/);
  assert.equal(tunnel.sourceName, "DC News Now");

  const stuart = byId.get("news-b8a3989e12dc728a");
  assert.equal(stuart.reviewStatus, "published");
  assert.equal(stuart.verified, true);
  assert.equal(stuart.outcome, "serious_injury");
  assert.equal(stuart.severity, "low");
  assert.equal(stuart.fatalities, 0);
  assert.equal(stuart.injured, 1);
  assert.equal(stuart.victimName, null);
  assert.equal(stuart.victimAgeBand, "10\u201319");
  assert.equal(stuart.driverStatus, "charged");
  assert.equal(stuart.vehicleType, "pickup");
  assert.equal(stuart.crashType, "hit-and-run");
  assert.equal(stuart.roadwayType, "Kanner Highway");
  assert.equal(stuart.lighting, "daylight");
  assert.equal(stuart.city, "Stuart");
  assert.equal(stuart.stateCode, "FL");
  assert.equal(stuart.region, "South");
  assert.equal(stuart.occurredOn, "2026-11-30");
  assert.equal(stuart.latitude, null);
  assert.match(stuart.summary, /8 a\.m\./);
  assert.match(stuart.summary, /15-year-old/);
  assert.match(stuart.summary, /sidewalk/);
  assert.match(stuart.summary, /not released/);
  assert.match(stuart.context, /Dec\. 3/);
  assert.match(stuart.context, /no pin/);
  assert.equal(stuart.sourceName, "WPBF");

  const newark = byId.get("news-21dbe05c3cdd356d");
  assert.ok(news[5].occurredOn >= newark.occurredOn);
  assert.equal(newark.reviewStatus, "published");
  assert.equal(newark.verified, true);
  assert.equal(newark.outcome, "serious_injury");
  assert.equal(newark.severity, "low");
  assert.equal(newark.fatalities, 0);
  assert.equal(newark.injured, 2);
  assert.equal(newark.victimName, null);
  assert.equal(newark.driverStatus, "unknown");
  assert.equal(newark.vehicleType, null);
  assert.equal(newark.roadwayType, "South 19th Street");
  assert.equal(newark.lighting, "dark");
  assert.equal(newark.city, "Newark");
  assert.equal(newark.stateCode, "NJ");
  assert.equal(newark.region, "Northeast");
  assert.equal(newark.occurredOn, "2026-12-04");
  assert.equal(newark.latitude, 40.73403);
  assert.equal(newark.longitude, -74.21196);
  assert.equal(newark.locationPrecision, "town");
  assert.match(newark.summary, /shortly after midnight/);
  assert.match(newark.summary, /non-life-threatening/);
  assert.match(newark.summary, /not released/);
  assert.match(newark.context, /Only one outlet/);
  assert.match(newark.context, /South Munn Avenue/);
  assert.match(newark.context, /Census Bureau/);
  assert.equal(newark.sourceName, "RLS Media");

  const fallbrook = byId.get("news-dccee14a8f020646");
  assert.equal(fallbrook.reviewStatus, "pending");
  assert.equal(fallbrook.verified, false);
  assert.equal(fallbrook.outcome, "serious_injury");
  assert.equal(fallbrook.severity, "high");
  assert.equal(fallbrook.fatalities, 0);
  assert.equal(fallbrook.injured, 1);
  assert.equal(fallbrook.victimName, null);
  assert.equal(fallbrook.helmet, "worn");
  assert.equal(fallbrook.roadwayType, "East Fallbrook Street");
  assert.equal(fallbrook.city, "Fallbrook");
  assert.equal(fallbrook.stateCode, "CA");
  assert.equal(fallbrook.region, "West");
  assert.equal(fallbrook.occurredOn, "2026-12-02");
  assert.equal(fallbrook.datePrecision, "day");
  assert.equal(fallbrook.latitude, 33.37648);
  assert.equal(fallbrook.longitude, -117.24518);
  assert.match(fallbrook.summary, /8:12 a\.m\./);
  assert.match(fallbrook.summary, /bicycle or an e-bike/);
  assert.match(fallbrook.context, /^Pending because no injury is confirmed/);
  assert.match(fallbrook.context, /Census Bureau/);
  assert.equal(fallbrook.sourceName, "Village News");

  const honolulu = byId.get("news-75e3b644776e0df0");
  assert.equal(honolulu.reviewStatus, "pending");
  assert.equal(honolulu.verified, false);
  assert.equal(honolulu.outcome, "serious_injury");
  assert.equal(honolulu.severity, "high");
  assert.equal(honolulu.fatalities, 0);
  assert.equal(honolulu.injured, 1);
  assert.equal(honolulu.victimName, null);
  assert.equal(honolulu.driverStatus, "fled");
  assert.equal(honolulu.crashType, "hit-and-run");
  assert.equal(honolulu.roadwayType, "North School Street");
  assert.equal(honolulu.city, "Honolulu");
  assert.equal(honolulu.stateCode, "HI");
  assert.equal(honolulu.region, "West");
  assert.equal(honolulu.occurredOn, "2026-12-02");
  assert.equal(honolulu.datePrecision, "published");
  assert.equal(honolulu.latitude, null);
  assert.match(honolulu.summary, /\$1,000/);
  assert.match(honolulu.context, /^Pending because the exact crash date/);
  assert.match(honolulu.context, /Star-Advertiser/);
  assert.match(honolulu.context, /no pin/);
  assert.equal(honolulu.sourceName, "KITV");

  const publishedRows = [stPaul, tunnel, stuart, newark];
  assert.equal(publishedRows.filter((row) => row.outcome === "killed").length, 1);
  assert.equal(publishedRows.filter((row) => row.outcome === "serious_injury").length, 3);
  assert.ok(publishedRows.every((row) => row.verified === true && row.reviewStatus === "published"));
  assert.equal(news.filter((row) => row.city === "St. Paul" && row.occurredOn === "2026-12-02").length, 1);
  assert.equal(news.filter((row) => row.city === "Stuart" && row.occurredOn === "2026-11-30").length, 1);
  assert.equal(news.filter((row) => row.city === "Newark" && row.occurredOn === "2026-12-04").length, 1);
  assert.equal(news.filter((row) => row.city === "Fallbrook").length, 2);
  assert.equal(
    news.filter((row) => row.city === "Washington" && row.stateCode === "DC" && row.occurredOn === "2026-12-02").length,
    1,
  );
  assert.equal(news.filter((row) => row.city === "Honolulu" && row.roadwayType === "North School Street").length, 1);

  const ids = new Set(news.map((row) => row.id));
  assert.equal(ids.size, news.length);
  const prepared = prepareImports(root);
  for (const row of [...publishedRows, fallbrook, honolulu]) {
    assert.ok(
      prepared.news.some((item) => item.id === row.id),
      row.id,
    );
  }
});

test("Dec 5 2026 desk sweep publishes confirmed crashes and queues the crash with no motor vehicle", () => {
  const news = JSON.parse(readFileSync(join(root, "data/crash-imports/news.json"), "utf8"));
  const byId = new Map(news.map((row) => [row.id, row]));

  const medford = byId.get("news-84a68356bf5f5608");
  assert.equal(medford.reviewStatus, "published");
  assert.equal(medford.verified, true);
  assert.equal(medford.ingestSource, "news");
  assert.equal(medford.datePrecision, "day");
  assert.equal(medford.outcome, "serious_injury");
  assert.equal(medford.severity, "high");
  assert.equal(medford.fatalities, 0);
  assert.equal(medford.injured, 1);
  assert.equal(medford.victimName, "Santos Bonilla");
  assert.equal(medford.victimAgeBand, "30\u201339");
  assert.equal(medford.driverStatus, "at_scene");
  assert.equal(medford.vehicleType, "car");
  assert.equal(medford.crashType, "other");
  assert.equal(medford.roadwayType, "East Woodside Avenue");
  assert.equal(medford.lighting, "dark");
  assert.equal(medford.city, "Medford");
  assert.equal(medford.stateCode, "NY");
  assert.equal(medford.region, "Northeast");
  assert.equal(medford.occurredOn, "2026-12-04");
  assert.equal(medford.latitude, null);
  assert.equal(medford.longitude, null);
  assert.match(medford.summary, /10:40 p\.m\./);
  assert.match(medford.summary, /Anthony Reyes/);
  assert.match(medford.summary, /Infiniti/);
  assert.match(medford.context, /no pin/);
  assert.equal(medford.sourceName, "Suffolk County Police Department");

  const modesto = byId.get("news-39636f414a0cc384");
  assert.equal(modesto.reviewStatus, "published");
  assert.equal(modesto.verified, true);
  assert.equal(modesto.outcome, "serious_injury");
  assert.equal(modesto.severity, "low");
  assert.equal(modesto.fatalities, 0);
  assert.equal(modesto.injured, 1);
  assert.equal(modesto.victimName, null);
  assert.equal(modesto.victimAgeBand, null);
  assert.equal(modesto.driverStatus, "charged");
  assert.equal(modesto.vehicleType, "car");
  assert.equal(modesto.crashType, "hit-and-run");
  assert.equal(modesto.roadwayType, null);
  assert.equal(modesto.lighting, "daylight");
  assert.equal(modesto.city, "Modesto");
  assert.equal(modesto.stateCode, "CA");
  assert.equal(modesto.region, "West");
  assert.equal(modesto.occurredOn, "2026-12-04");
  assert.equal(modesto.latitude, null);
  assert.match(modesto.summary, /8:30 a\.m\./);
  assert.match(modesto.summary, /Anthony Maceo Torres/);
  assert.match(modesto.summary, /not released/);
  assert.match(modesto.context, /no pin/);
  assert.match(modesto.context, /Anthony Maceo/);
  assert.equal(modesto.sourceName, "CBS Sacramento");

  const wichita = byId.get("news-8c0a699de7c3378d");
  assert.equal(wichita.reviewStatus, "published");
  assert.equal(wichita.verified, true);
  assert.equal(wichita.outcome, "serious_injury");
  assert.equal(wichita.severity, "low");
  assert.equal(wichita.fatalities, 0);
  assert.equal(wichita.injured, 1);
  assert.equal(wichita.victimName, null);
  assert.equal(wichita.victimAgeBand, "30\u201339");
  assert.equal(wichita.driverStatus, "charged");
  assert.equal(wichita.crashType, "other");
  assert.equal(wichita.roadwayType, "East Harry Street");
  assert.equal(wichita.lighting, "daylight");
  assert.equal(wichita.city, "Wichita");
  assert.equal(wichita.stateCode, "KS");
  assert.equal(wichita.region, "Midwest");
  assert.equal(wichita.occurredOn, "2026-12-04");
  assert.equal(wichita.latitude, 37.66453);
  assert.equal(wichita.longitude, -97.30621);
  assert.equal(wichita.locationPrecision, "town");
  assert.match(wichita.summary, /3:44 p\.m\./);
  assert.match(wichita.summary, /36-year-old/);
  assert.match(wichita.summary, /not released/);
  assert.match(wichita.context, /Census Bureau/);
  assert.match(wichita.context, /not counted/);
  assert.equal(wichita.sourceName, "KWCH");

  const milton = byId.get("news-11709836710fc87f");
  assert.equal(milton.reviewStatus, "published");
  assert.equal(milton.verified, true);
  assert.equal(milton.outcome, "serious_injury");
  assert.equal(milton.severity, "moderate");
  assert.equal(milton.fatalities, 0);
  assert.equal(milton.injured, 1);
  assert.equal(milton.victimName, null);
  assert.equal(milton.victimAgeBand, "10\u201319");
  assert.equal(milton.driverStatus, "unknown");
  assert.equal(milton.crashType, "intersection");
  assert.equal(milton.roadwayType, "Glover Lane");
  assert.equal(milton.lighting, "daylight");
  assert.equal(milton.helmet, "worn");
  assert.equal(milton.city, "Milton");
  assert.equal(milton.stateCode, "FL");
  assert.equal(milton.region, "South");
  assert.equal(milton.occurredOn, "2026-12-04");
  assert.equal(milton.latitude, 30.63109);
  assert.equal(milton.longitude, -87.06423);
  assert.match(milton.summary, /2:56 p\.m\./);
  assert.match(milton.summary, /e-bike/);
  assert.match(milton.summary, /not released/);
  assert.match(milton.context, /Jennifer Frank/);
  assert.match(milton.context, /Census Bureau/);
  assert.equal(milton.sourceName, "Santa Rosa Press Gazette");

  const euclid = byId.get("news-864954d11f1b9455");
  assert.equal(euclid.reviewStatus, "pending");
  assert.equal(euclid.verified, false);
  assert.equal(euclid.outcome, "serious_injury");
  assert.equal(euclid.severity, "high");
  assert.equal(euclid.fatalities, 0);
  assert.equal(euclid.injured, 1);
  assert.equal(euclid.victimName, null);
  assert.equal(euclid.city, "Des Moines");
  assert.equal(euclid.stateCode, "IA");
  assert.equal(euclid.region, "Midwest");
  assert.equal(euclid.occurredOn, "2026-12-04");
  assert.equal(euclid.roadwayType, "East Euclid Avenue");
  assert.equal(euclid.latitude, 41.62773);
  assert.equal(euclid.longitude, -93.59019);
  assert.match(euclid.summary, /e-bike/);
  assert.match(euclid.context, /^Pending because no report says a motor vehicle was involved/);
  assert.equal(euclid.sourceName, "KCCI");

  const wausau = byId.get("news-280120d9d90d0ee8");
  assert.equal(wausau.reviewStatus, "published");
  assert.equal(wausau.verified, true);
  assert.equal(wausau.severity, "low");
  assert.equal(wausau.driverStatus, "at_scene");
  assert.equal(wausau.crashType, "intersection");
  assert.equal(wausau.latitude, 44.95285);
  assert.equal(wausau.longitude, -89.62319);
  assert.match(wausau.summary, /right leg/);
  assert.match(wausau.summary, /76-year-old/);

  const tremont = byId.get("news-943083dcd85b9a8c");
  assert.equal(tremont.reviewStatus, "published");
  assert.equal(tremont.outcome, "killed");
  assert.equal(tremont.fatalities, 1);
  assert.equal(tremont.injured, 0);
  assert.equal(tremont.victimName, "Anthony Tremont");
  assert.equal(tremont.city, "Longwood");
  assert.equal(tremont.occurredOn, "2026-11-30");
  assert.match(tremont.summary, /Dec\. 3/);
  assert.match(tremont.context, /Longwood/);
  assert.match(tremont.context, /Sweetwater/);

  const stuart = byId.get("news-b8a3989e12dc728a");
  assert.equal(stuart.reviewStatus, "published");
  assert.equal(stuart.driverStatus, "charged");
  assert.equal(stuart.occurredOn, "2026-11-30");
  assert.match(stuart.summary, /William Vryce West/);
  assert.match(stuart.context, /no pin/);

  const publishedRows = [medford, modesto, wichita, milton];
  assert.equal(publishedRows.filter((row) => row.outcome === "killed").length, 0);
  assert.equal(publishedRows.filter((row) => row.outcome === "serious_injury").length, 4);
  assert.ok(publishedRows.every((row) => row.verified === true && row.reviewStatus === "published"));
  assert.equal(news.filter((row) => row.victimName === "Santos Bonilla").length, 1);
  assert.equal(news.filter((row) => row.victimName === "Anthony Tremont").length, 1);
  assert.equal(news.filter((row) => row.victimName === "Anthony Maceo Torres").length, 0);
  assert.equal(news.filter((row) => row.city === "Modesto").length, 1);
  assert.equal(news.filter((row) => row.city === "Medford").length, 2);
  assert.equal(news.filter((row) => row.city === "Wichita" && row.stateCode === "KS").length, 1);
  assert.equal(news.filter((row) => row.city === "Milton" && row.stateCode === "FL").length, 1);
  assert.equal(news.filter((row) => row.city === "Wausau").length, 1);
  assert.equal(news.filter((row) => row.city === "Fairfax").length, 0);
  assert.equal(news.filter((row) => row.victimName === "David Varner").length, 1);
  assert.equal(news.filter((row) => row.victimName === "Gabriel Lopez").length, 1);
  assert.equal(news.filter((row) => row.city === "Stuart" && row.occurredOn === "2026-11-30").length, 1);
  assert.equal(news.filter((row) => row.city === "St. Paul" && row.occurredOn === "2026-12-02").length, 1);
  assert.equal(news.filter((row) => row.city === "Des Moines" && row.occurredOn === "2026-12-02").length, 1);
  assert.equal(news.filter((row) => row.city === "Des Moines" && row.occurredOn === "2026-12-04").length, 1);
  assert.equal(news.filter((row) => row.city === "Longwood").length, 1);
  assert.equal(news.filter((row) => row.city === "Wekiva Springs").length, 0);
  assert.ok(news[5].occurredOn >= "2026-12-04");

  const ids = new Set(news.map((row) => row.id));
  assert.equal(ids.size, news.length);
  const prepared = prepareImports(root);
  for (const row of [...publishedRows, euclid, wausau, tremont, stuart]) {
    assert.ok(
      prepared.news.some((item) => item.id === row.id),
      row.id,
    );
  }
});

test("Dec 6 2026 desk sweep publishes the Owensboro injury and keeps the Longwood death as one row", () => {
  const news = JSON.parse(readFileSync(join(root, "data/crash-imports/news.json"), "utf8"));
  const byId = new Map(news.map((row) => [row.id, row]));

  const owensboro = byId.get("news-ea143821b905436c");
  assert.ok(news[5].occurredOn >= owensboro.occurredOn);
  assert.equal(owensboro.reviewStatus, "published");
  assert.equal(owensboro.verified, true);
  assert.equal(owensboro.ingestSource, "news");
  assert.equal(owensboro.datePrecision, "day");
  assert.equal(owensboro.outcome, "serious_injury");
  assert.equal(owensboro.severity, "high");
  assert.equal(owensboro.fatalities, 0);
  assert.equal(owensboro.injured, 1);
  assert.equal(owensboro.victimName, null);
  assert.equal(owensboro.victimAgeBand, null);
  assert.equal(owensboro.driverStatus, "unknown");
  assert.equal(owensboro.vehicleType, "car");
  assert.equal(owensboro.crashType, "intersection");
  assert.equal(owensboro.roadwayType, "Ford Avenue");
  assert.equal(owensboro.lighting, "dark");
  assert.equal(owensboro.helmet, "unknown");
  assert.equal(owensboro.city, "Owensboro");
  assert.equal(owensboro.stateCode, "KY");
  assert.equal(owensboro.region, "South");
  assert.equal(owensboro.occurredOn, "2026-12-04");
  assert.equal(owensboro.latitude, 37.75233);
  assert.equal(owensboro.longitude, -87.12676);
  assert.equal(owensboro.locationPrecision, "town");
  assert.match(owensboro.summary, /shortly after 9 p\.m\./);
  assert.match(owensboro.summary, /e-bike/);
  assert.match(owensboro.summary, /life-threatening/);
  assert.match(owensboro.summary, /not released/);
  assert.match(owensboro.summary, /South Griffith Avenue/);
  assert.match(owensboro.context, /just before 9 p\.m\./);
  assert.match(owensboro.context, /eastbound/);
  assert.match(owensboro.context, /less reliable/);
  assert.match(owensboro.context, /Census Bureau/);
  assert.equal(owensboro.sourceName, "The Owensboro Times");
  assert.equal(
    owensboro.sourceUrl,
    "https://www.owensborotimes.com/news/2026/12/opd-juvenile-suffers-life-threatening-injuries-in-e-bike-collision/",
  );

  const tremont = byId.get("news-943083dcd85b9a8c");
  assert.equal(tremont.reviewStatus, "published");
  assert.equal(tremont.verified, true);
  assert.equal(tremont.outcome, "killed");
  assert.equal(tremont.fatalities, 1);
  assert.equal(tremont.injured, 0);
  assert.equal(tremont.victimName, "Anthony Tremont");
  assert.equal(tremont.victimAgeBand, "10\u201319");
  assert.equal(tremont.helmet, "worn");
  assert.equal(tremont.crashType, "intersection");
  assert.equal(tremont.vehicleType, "Hummer pickup");
  assert.equal(tremont.driverStatus, "at_scene");
  assert.equal(tremont.city, "Longwood");
  assert.equal(tremont.stateCode, "FL");
  assert.equal(tremont.region, "South");
  assert.equal(tremont.occurredOn, "2026-11-30");
  assert.equal(tremont.latitude, null);
  assert.equal(tremont.longitude, null);
  assert.equal(tremont.locationPrecision, null);
  assert.match(tremont.summary, /GoFundMe/);
  assert.match(tremont.summary, /helmet/);
  assert.match(tremont.context, /Dec\. 3/);
  assert.match(tremont.context, /Sweetwater/);
  assert.match(tremont.context, /Riverbend/);
  assert.match(tremont.context, /no pin/);
  assert.equal(tremont.sourceName, "WFTV");

  assert.equal(news.filter((row) => row.victimName === "Anthony Tremont").length, 1);
  assert.equal(news.filter((row) => row.city === "Longwood" && row.occurredOn === "2026-11-30").length, 1);
  assert.equal(news.filter((row) => row.city === "Owensboro" && row.occurredOn === "2026-12-04").length, 1);
  assert.equal(
    news.filter((row) => row.stateCode === "FL" && row.occurredOn === "2026-11-30" && /Riverbend/.test(row.summary))
      .length,
    1,
  );

  const ids = new Set(news.map((row) => row.id));
  assert.equal(ids.size, news.length);
  const prepared = prepareImports(root);
  for (const row of [owensboro, tremont]) {
    assert.ok(
      prepared.news.some((item) => item.id === row.id),
      row.id,
    );
  }
});

test("Dec 7 2026 desk sweep publishes four bicycle crashes and queues the West Palm Beach train death", () => {
  const news = JSON.parse(readFileSync(join(root, "data/crash-imports/news.json"), "utf8"));
  const byId = new Map(news.map((row) => [row.id, row]));

  const sanAntonio = byId.get("news-4d40c14929156a17");
  assert.equal(news[58].id, sanAntonio.id);
  assert.equal(sanAntonio.reviewStatus, "published");
  assert.equal(sanAntonio.verified, true);
  assert.equal(sanAntonio.ingestSource, "news");
  assert.equal(sanAntonio.datePrecision, "day");
  assert.equal(sanAntonio.outcome, "serious_injury");
  assert.equal(sanAntonio.severity, "low");
  assert.equal(sanAntonio.fatalities, 0);
  assert.equal(sanAntonio.injured, 1);
  assert.equal(sanAntonio.victimName, null);
  assert.equal(sanAntonio.victimAgeBand, null);
  assert.equal(sanAntonio.driverStatus, "at_scene");
  assert.equal(sanAntonio.vehicleType, "truck");
  assert.equal(sanAntonio.crashType, "other");
  assert.equal(sanAntonio.roadwayType, "Huebner Road");
  assert.equal(sanAntonio.lighting, "dark");
  assert.equal(sanAntonio.city, "San Antonio");
  assert.equal(sanAntonio.stateCode, "TX");
  assert.equal(sanAntonio.region, "South");
  assert.equal(sanAntonio.occurredOn, "2026-12-06");
  assert.equal(sanAntonio.latitude, 29.54255);
  assert.equal(sanAntonio.longitude, -98.58095);
  assert.equal(sanAntonio.locationPrecision, "town");
  assert.match(sanAntonio.summary, /around midnight/);
  assert.match(sanAntonio.summary, /private driveway/);
  assert.match(sanAntonio.summary, /non-life-threatening/);
  assert.match(sanAntonio.summary, /not released/);
  assert.match(sanAntonio.context, /12:28 a\.m\./);
  assert.match(sanAntonio.context, /12:23 a\.m\./);
  assert.match(sanAntonio.context, /Census Bureau/);
  assert.equal(sanAntonio.sourceName, "KSAT");
  assert.equal(
    sanAntonio.sourceUrl,
    "https://www.ksat.com/news/local/2026/12/06/bicyclist-hospitalized-after-being-struck-pinned-under-truck-on-northwest-side-police-say/",
  );

  const santaBarbara = byId.get("news-5b2e7d5964082b1c");
  assert.equal(news[59].id, santaBarbara.id);
  assert.equal(santaBarbara.reviewStatus, "published");
  assert.equal(santaBarbara.verified, true);
  assert.equal(santaBarbara.outcome, "killed");
  assert.equal(santaBarbara.severity, "critical");
  assert.equal(santaBarbara.fatalities, 1);
  assert.equal(santaBarbara.injured, 0);
  assert.equal(santaBarbara.victimName, 'Andre "Dre" Simon Vallejo');
  assert.equal(santaBarbara.victimAgeBand, "50\u201359");
  assert.equal(santaBarbara.driverStatus, "at_scene");
  assert.equal(santaBarbara.vehicleType, "car");
  assert.equal(santaBarbara.crashType, "intersection");
  assert.equal(santaBarbara.roadwayType, "West Mission Street");
  assert.equal(santaBarbara.lighting, "daylight");
  assert.equal(santaBarbara.city, "Santa Barbara");
  assert.equal(santaBarbara.stateCode, "CA");
  assert.equal(santaBarbara.region, "West");
  assert.equal(santaBarbara.occurredOn, "2026-12-06");
  assert.equal(santaBarbara.latitude, 34.42338);
  assert.equal(santaBarbara.longitude, -119.72246);
  assert.equal(santaBarbara.locationPrecision, "town");
  assert.match(santaBarbara.summary, /2:15 p\.m\./);
  assert.match(santaBarbara.summary, /e-bike/);
  assert.match(santaBarbara.summary, /CPR/);
  assert.match(santaBarbara.summary, /DUI is not suspected/);
  assert.match(santaBarbara.summary, /Andre "Dre" Simon Vallejo/);
  assert.match(santaBarbara.summary, /died later that day/);
  assert.match(santaBarbara.context, /Nathan Beltran/);
  assert.match(santaBarbara.context, /adult male/);
  assert.match(santaBarbara.context, /Census Bureau/);
  assert.equal(santaBarbara.sourceName, "Noozhawk");
  assert.equal(
    santaBarbara.sourceUrl,
    "https://www.noozhawk.com/bicyclist-critically-injured-in-collision-with-vehicle-on-santa-barbaras-westside/",
  );

  const gastonia = byId.get("news-e912cfaa9e2cbf88");
  assert.equal(news[60].id, gastonia.id);
  assert.equal(gastonia.reviewStatus, "published");
  assert.equal(gastonia.verified, true);
  assert.equal(gastonia.outcome, "killed");
  assert.equal(gastonia.severity, "critical");
  assert.equal(gastonia.fatalities, 1);
  assert.equal(gastonia.injured, 0);
  assert.equal(gastonia.victimName, "Courtney Shea Landers");
  assert.equal(gastonia.victimAgeBand, "30\u201339");
  assert.equal(gastonia.driverStatus, "unknown");
  assert.equal(gastonia.vehicleType, "car");
  assert.equal(gastonia.crashType, "intersection");
  assert.equal(gastonia.roadwayType, "Bessemer City Road");
  assert.equal(gastonia.lighting, "dark");
  assert.equal(gastonia.city, "Gastonia");
  assert.equal(gastonia.stateCode, "NC");
  assert.equal(gastonia.region, "South");
  assert.equal(gastonia.occurredOn, "2026-12-06");
  assert.equal(gastonia.latitude, 35.27875);
  assert.equal(gastonia.longitude, -81.23333);
  assert.equal(gastonia.locationPrecision, "town");
  assert.match(gastonia.summary, /6:30 p\.m\./);
  assert.match(gastonia.summary, /passenger vehicle/);
  assert.match(gastonia.summary, /Shannon Bradley Road/);
  assert.match(gastonia.context, /Queen City News/);
  assert.match(gastonia.context, /WSOC/);
  assert.match(gastonia.context, /Census Bureau/);
  assert.equal(gastonia.sourceName, "WCNC");
  assert.equal(
    gastonia.sourceUrl,
    "https://www.wcnc.com/article/news/local/gastonia-police-investigating-deadly-crash-involving-bicyclist/275-91ed5b97-c6be-4d3a-adf7-62130772af3d",
  );

  const roswell = byId.get("news-01a26932301da7bd");
  assert.equal(news[61].id, roswell.id);
  assert.equal(roswell.reviewStatus, "published");
  assert.equal(roswell.verified, true);
  assert.equal(roswell.outcome, "killed");
  assert.equal(roswell.severity, "critical");
  assert.equal(roswell.fatalities, 1);
  assert.equal(roswell.injured, 0);
  assert.equal(roswell.victimName, "Jeramy Scott Segura");
  assert.equal(roswell.victimAgeBand, "40\u201349");
  assert.equal(roswell.driverStatus, "at_scene");
  assert.equal(roswell.vehicleType, "pickup");
  assert.equal(roswell.crashType, "intersection");
  assert.equal(roswell.roadwayType, "South Union Avenue");
  assert.equal(roswell.lighting, "dusk");
  assert.equal(roswell.city, "Roswell");
  assert.equal(roswell.stateCode, "NM");
  assert.equal(roswell.region, "West");
  assert.equal(roswell.occurredOn, "2026-12-05");
  assert.equal(roswell.latitude, 33.39197);
  assert.equal(roswell.longitude, -104.53609);
  assert.equal(roswell.locationPrecision, "town");
  assert.match(roswell.summary, /5:15 p\.m\./);
  assert.match(roswell.summary, /48-year-old/);
  assert.match(roswell.summary, /Jeramy Scott Segura/);
  assert.match(roswell.summary, /outside the crosswalk/);
  assert.match(roswell.context, /KOB/);
  assert.match(roswell.context, /Census Bureau/);
  assert.equal(roswell.sourceName, "KRQE");
  assert.equal(
    roswell.sourceUrl,
    "https://www.krqe.com/news/new-mexico/man-killed-in-vehicle-and-bicycle-crash-in-roswell-saturday-evening/",
  );

  const train = byId.get("news-27ae6a72d211a9fc");
  assert.equal(news[62].id, train.id);
  assert.equal(train.reviewStatus, "pending");
  assert.equal(train.verified, false);
  assert.equal(train.ingestSource, "news");
  assert.equal(train.datePrecision, "day");
  assert.equal(train.outcome, "killed");
  assert.equal(train.severity, "critical");
  assert.equal(train.fatalities, 1);
  assert.equal(train.injured, 0);
  assert.equal(train.victimName, null);
  assert.equal(train.victimAgeBand, "10\u201319");
  assert.equal(train.driverStatus, "unknown");
  assert.equal(train.vehicleType, null);
  assert.equal(train.crashType, "other");
  assert.equal(train.roadwayType, "Palm Beach Lakes Boulevard");
  assert.equal(train.lighting, "dark");
  assert.equal(train.city, "West Palm Beach");
  assert.equal(train.stateCode, "FL");
  assert.equal(train.region, "South");
  assert.equal(train.occurredOn, "2026-12-04");
  assert.equal(train.latitude, 26.72468);
  assert.equal(train.longitude, -80.06337);
  assert.equal(train.locationPrecision, "town");
  assert.match(train.summary, /7 p\.m\./);
  assert.match(train.summary, /15-year-old/);
  assert.match(train.summary, /Tri-Rail/);
  assert.match(train.summary, /not released/);
  assert.match(train.context, /^Pending because no motor vehicle was involved/);
  assert.match(train.context, /Dec\. 4/);
  assert.match(train.context, /Census Bureau/);
  assert.equal(train.sourceName, "WPBF");
  assert.equal(
    train.sourceUrl,
    "https://www.wpbf.com/article/boy-15-bike-fatally-struck-tri-rail-train-west-palm/74621790",
  );

  const publishedRows = [sanAntonio, santaBarbara, gastonia, roswell];
  assert.equal(publishedRows.filter((row) => row.outcome === "killed").length, 3);
  assert.equal(publishedRows.filter((row) => row.outcome === "serious_injury").length, 1);
  assert.ok(
    publishedRows.every((row) => row.verified === true && row.reviewStatus === "published"),
  );
  assert.equal(news.filter((row) => row.victimName === "Courtney Shea Landers").length, 1);
  assert.equal(news.filter((row) => row.city === "Gastonia").length, 1);
  assert.equal(news.filter((row) => row.city === "Roswell" && row.stateCode === "NM").length, 1);
  assert.equal(
    news.filter((row) => row.city === "San Antonio" && row.roadwayType === "Huebner Road").length,
    1,
  );
  assert.equal(
    news.filter((row) => row.city === "Santa Barbara" && row.occurredOn === "2026-12-06").length,
    1,
  );
  assert.equal(
    news.filter((row) => row.city === "Santa Barbara" && row.occurredOn === "2026-11-22").length,
    1,
  );
  assert.equal(
    news.filter((row) => row.city === "West Palm Beach" && row.occurredOn === "2026-12-04").length,
    1,
  );
  assert.equal(
    news.filter((row) => row.city === "West Palm Beach" && row.occurredOn === "2026-11-11").length,
    1,
  );
  assert.equal(byId.get("news-437fb008d485f68f").reviewStatus, "pending");
  assert.equal(byId.get("news-1a9196140f7ee720").reviewStatus, "published");
  assert.equal(news[63].id, "news-ea143821b905436c");

  const ids = new Set(news.map((row) => row.id));
  assert.equal(ids.size, news.length);
  const prepared = prepareImports(root);
  for (const row of [...publishedRows, train]) {
    assert.ok(
      prepared.news.some((item) => item.id === row.id),
      row.id,
    );
  }
});

test("Dec 8 2026 desk sweep publishes twelve bicycle crashes and queues two uncertain bikes", () => {
  const news = JSON.parse(readFileSync(join(root, "data/crash-imports/news.json"), "utf8"));
  const byId = new Map(news.map((row) => [row.id, row]));

  const jacksonville = byId.get("news-453d604dd28a9158");
  assert.equal(news[44].id, jacksonville.id);
  assert.equal(jacksonville.reviewStatus, "published");
  assert.equal(jacksonville.verified, true);
  assert.equal(jacksonville.outcome, "killed");
  assert.equal(jacksonville.fatalities, 1);
  assert.equal(jacksonville.injured, 0);
  assert.equal(jacksonville.victimName, null);
  assert.equal(jacksonville.victimAgeBand, "50\u201359");
  assert.equal(jacksonville.helmet, "no");
  assert.equal(jacksonville.driverStatus, "fled");
  assert.equal(jacksonville.vehicleType, "car");
  assert.equal(jacksonville.crashType, "hit-and-run");
  assert.equal(jacksonville.city, "Jacksonville");
  assert.equal(jacksonville.occurredOn, "2026-12-07");
  assert.equal(jacksonville.latitude, 30.32622);
  assert.equal(jacksonville.longitude, -81.65792);
  assert.match(jacksonville.summary, /7:30 p\.m\./);
  assert.match(jacksonville.summary, /Chevrolet Impala/);
  assert.match(jacksonville.summary, /not released/);
  assert.match(jacksonville.context, /OpenStreetMap town point/);
  assert.equal(jacksonville.sourceName, "News4JAX");

  const minter = byId.get("news-c444fa27b5ed7a37");
  assert.equal(news[45].id, minter.id);
  assert.equal(minter.reviewStatus, "published");
  assert.equal(minter.verified, true);
  assert.equal(minter.outcome, "killed");
  assert.equal(minter.victimName, "Randy Minter");
  assert.equal(minter.victimAgeBand, "70\u201379");
  assert.equal(minter.helmet, "no");
  assert.equal(minter.crashType, "hit-from-behind");
  assert.equal(minter.driverStatus, "at_scene");
  assert.equal(minter.city, "Menifee");
  assert.equal(minter.occurredOn, "2026-12-07");
  assert.equal(minter.latitude, 33.6864);
  assert.equal(minter.longitude, -117.17786);
  assert.match(minter.summary, /Class 3 e-bike/);
  assert.match(minter.context, /Albion Lane/);
  assert.match(minter.context, /Albion Road/);
  assert.match(minter.context, /OpenStreetMap town point/);

  const hayward = byId.get("news-5859fb548199f370");
  assert.equal(hayward.reviewStatus, "published");
  assert.equal(hayward.verified, true);
  assert.equal(hayward.outcome, "killed");
  assert.equal(hayward.fatalities, 1);
  assert.equal(hayward.victimName, null);
  assert.equal(hayward.victimAgeBand, "50\u201359");
  assert.equal(hayward.policeReportId, "2026-064609");
  assert.equal(hayward.crashType, "intersection");
  assert.equal(hayward.city, "Hayward");
  assert.equal(hayward.occurredOn, "2026-11-24");
  assert.equal(hayward.latitude, 37.66228);
  assert.equal(hayward.longitude, -122.08447);
  assert.match(hayward.summary, /Nov\. 26/);
  assert.match(hayward.context, /Census Bureau/);

  const higgins = byId.get("news-ace5e513d78c41ef");
  assert.equal(higgins.reviewStatus, "published");
  assert.equal(higgins.verified, true);
  assert.equal(higgins.outcome, "killed");
  assert.equal(higgins.victimName, "Dennis Higgins");
  assert.equal(higgins.victimAgeBand, "60\u201369");
  assert.equal(higgins.vehicleType, null);
  assert.equal(higgins.lighting, null);
  assert.equal(higgins.city, "Jacksonville");
  assert.equal(higgins.occurredOn, "2026-12-03");
  assert.equal(higgins.latitude, jacksonville.latitude);
  assert.equal(higgins.longitude, jacksonville.longitude);
  assert.match(higgins.summary, /GoFundMe/);
  assert.match(higgins.context, /does not name a motor vehicle/);
  assert.match(higgins.context, /OpenStreetMap town point/);

  const middleton = byId.get("news-3a5f1ed4714ff453");
  assert.equal(middleton.reviewStatus, "published");
  assert.equal(middleton.verified, true);
  assert.equal(middleton.outcome, "serious_injury");
  assert.equal(middleton.severity, "high");
  assert.equal(middleton.fatalities, 0);
  assert.equal(middleton.injured, 1);
  assert.equal(middleton.victimAgeBand, "10\u201319");
  assert.equal(middleton.driverStatus, "fled");
  assert.equal(middleton.vehicleType, "flatbed truck");
  assert.equal(middleton.crashType, "hit-and-run");
  assert.equal(middleton.city, "Middleton");
  assert.equal(middleton.stateCode, "WI");
  assert.equal(middleton.occurredOn, "2026-12-07");
  assert.equal(middleton.latitude, 43.10899);
  assert.equal(middleton.longitude, -89.50175);
  assert.match(middleton.summary, /significant injuries/);
  assert.match(middleton.context, /Census Bureau/);
  assert.match(middleton.context, /7:52 a\.m\./);

  const harlingen = byId.get("news-5cf34e45fe106b47");
  assert.equal(harlingen.reviewStatus, "published");
  assert.equal(harlingen.verified, true);
  assert.equal(harlingen.outcome, "serious_injury");
  assert.equal(harlingen.severity, "moderate");
  assert.equal(harlingen.city, "Harlingen");
  assert.equal(harlingen.occurredOn, "2026-12-07");
  assert.equal(harlingen.latitude, 26.19075);
  assert.equal(harlingen.longitude, -97.69606);
  assert.match(harlingen.summary, /7700 block/);
  assert.match(harlingen.context, /OpenStreetMap town point/);

  const newCaney = byId.get("news-b9bff5c164096d23");
  assert.equal(newCaney.reviewStatus, "published");
  assert.equal(newCaney.verified, true);
  assert.equal(newCaney.outcome, "serious_injury");
  assert.equal(newCaney.severity, "critical");
  assert.equal(newCaney.city, "New Caney");
  assert.equal(newCaney.roadwayType, "FM 1485");
  assert.equal(newCaney.occurredOn, "2026-12-07");
  assert.equal(newCaney.latitude, 30.15522);
  assert.equal(newCaney.longitude, -95.21132);
  assert.match(newCaney.summary, /e-bike/);
  assert.match(newCaney.context, /OpenStreetMap town point for New Caney/);

  const milford = byId.get("news-28cebf7b97fccf0b");
  assert.equal(milford.reviewStatus, "published");
  assert.equal(milford.verified, true);
  assert.equal(milford.outcome, "serious_injury");
  assert.equal(milford.severity, "moderate");
  assert.equal(milford.driverStatus, "at_scene");
  assert.equal(milford.vehicleType, "truck");
  assert.equal(milford.city, "Milford");
  assert.equal(milford.stateCode, "MA");
  assert.equal(milford.occurredOn, "2026-11-22");
  assert.equal(milford.latitude, 42.14289);
  assert.equal(milford.longitude, -71.51646);
  assert.match(milford.summary, /Emesson Vieira De Pina/);
  assert.match(milford.context, /OpenStreetMap town point/);

  const glendora = byId.get("news-e8723be1328b081b");
  assert.equal(glendora.reviewStatus, "published");
  assert.equal(glendora.verified, true);
  assert.equal(glendora.outcome, "serious_injury");
  assert.equal(glendora.severity, "high");
  assert.equal(glendora.driverStatus, "at_scene");
  assert.equal(glendora.city, "Glendora");
  assert.equal(glendora.occurredOn, "2026-12-06");
  assert.equal(glendora.latitude, 34.13598);
  assert.equal(glendora.longitude, -117.84347);
  assert.match(glendora.summary, /Burnaby Drive/);
  assert.match(glendora.context, /Census Bureau/);

  const hillard = byId.get("news-ff8803a64fe4e2de");
  assert.equal(hillard.reviewStatus, "published");
  assert.equal(hillard.verified, true);
  assert.equal(hillard.outcome, "killed");
  assert.equal(hillard.victimName, "Jeffrey Hillard");
  assert.equal(hillard.victimAgeBand, "20\u201329");
  assert.equal(hillard.helmet, "no");
  assert.equal(hillard.driverStatus, "charged");
  assert.equal(hillard.crashType, "hit-and-run");
  assert.equal(hillard.city, "Warren Township");
  assert.equal(hillard.occurredOn, "2026-02-26");
  assert.equal(hillard.latitude, 41.23404);
  assert.equal(hillard.longitude, -80.89813);
  assert.match(hillard.summary, /Kerri Haynes/);
  assert.match(hillard.context, /Jeffery/);
  assert.match(hillard.context, /OpenStreetMap town point/);

  const gomez = byId.get("news-5eb35e009d988419");
  assert.equal(gomez.reviewStatus, "published");
  assert.equal(gomez.verified, true);
  assert.equal(gomez.outcome, "killed");
  assert.equal(gomez.victimName, "Damian Gomez");
  assert.equal(gomez.victimAgeBand, "10\u201319");
  assert.equal(gomez.driverStatus, "charged");
  assert.equal(gomez.vehicleType, "SUV");
  assert.equal(gomez.city, "Chicago");
  assert.equal(gomez.occurredOn, "2026-04-05");
  assert.equal(gomez.latitude, 41.77897);
  assert.equal(gomez.longitude, -87.70314);
  assert.match(gomez.summary, /DoorDash/);
  assert.match(gomez.context, /Damien/);
  assert.match(gomez.context, /Census Bureau/);

  const marquez = byId.get("news-24abedd92140a21e");
  assert.equal(marquez.reviewStatus, "published");
  assert.equal(marquez.verified, true);
  assert.equal(marquez.outcome, "killed");
  assert.equal(marquez.victimName, "Juan Martin Marquez Luna");
  assert.equal(marquez.victimAgeBand, "50\u201359");
  assert.equal(marquez.driverStatus, "charged");
  assert.equal(marquez.vehicleType, "pickup");
  assert.equal(marquez.city, "Chicago");
  assert.equal(marquez.occurredOn, "2026-09-14");
  assert.equal(marquez.latitude, 41.79763);
  assert.equal(marquez.longitude, -87.75031);
  assert.match(marquez.summary, /e-bike/);
  assert.match(marquez.summary, /Juan Venegas/);
  assert.match(marquez.context, /5600 South Archer Avenue/);

  const bloomington = byId.get("news-c6c08ab6ef240340");
  assert.equal(news[56].id, bloomington.id);
  assert.equal(bloomington.reviewStatus, "published");
  assert.equal(bloomington.verified, true);
  assert.equal(bloomington.victimName, "Landen D. Huffman");
  assert.equal(bloomington.outcome, "killed");
  assert.equal(bloomington.city, "Bloomington");
  assert.equal(bloomington.occurredOn, "2026-12-07");
  assert.equal(bloomington.latitude, 40.47978);
  assert.equal(bloomington.longitude, -88.99391);
  assert.match(bloomington.context, /WGLT still calls it a motorized bicycle/);
  assert.match(bloomington.context, /OpenStreetMap town point/);

  const indianapolis = byId.get("news-dcbf6bdf212f568d");
  assert.equal(news[57].id, indianapolis.id);
  assert.equal(indianapolis.reviewStatus, "pending");
  assert.equal(indianapolis.verified, false);
  assert.equal(indianapolis.outcome, "serious_injury");
  assert.equal(indianapolis.severity, "high");
  assert.equal(indianapolis.city, "Indianapolis");
  assert.equal(indianapolis.occurredOn, "2026-12-07");
  assert.equal(indianapolis.latitude, 39.76066);
  assert.equal(indianapolis.longitude, -85.9901);
  assert.match(indianapolis.context, /^Pending because police described an electric mini bike/);
  assert.match(indianapolis.context, /Census Bureau/);

  const published = [
    jacksonville,
    minter,
    hayward,
    higgins,
    middleton,
    harlingen,
    newCaney,
    milford,
    glendora,
    hillard,
    gomez,
    marquez,
  ];
  assert.ok(published.every((row) => row.verified === true && row.reviewStatus === "published"));
  assert.equal(published.filter((row) => row.outcome === "killed").length, 7);
  assert.equal(published.filter((row) => row.outcome === "serious_injury").length, 5);
  assert.equal(news.filter((row) => row.victimName === "Randy Minter").length, 1);
  assert.equal(news.filter((row) => row.victimName === "Dennis Higgins").length, 1);
  assert.equal(news.filter((row) => row.victimName === "Jeffrey Hillard").length, 1);
  assert.equal(news.filter((row) => row.victimName === "Damian Gomez").length, 1);
  assert.equal(news.filter((row) => row.victimName === "Juan Martin Marquez Luna").length, 1);
  assert.equal(news.filter((row) => row.victimName === "Jeramy Scott Segura").length, 1);
  assert.equal(
    news.filter((row) => /Bridgeport/.test(row.summary) && /tree/.test(row.summary)).length,
    0,
  );
  assert.equal(news.filter((row) => /Keegan Grover/.test(JSON.stringify(row))).length, 0);
  assert.equal(byId.get("news-5b2e7d5964082b1c").outcome, "killed");
  assert.equal(byId.get("news-01a26932301da7bd").victimName, "Jeramy Scott Segura");
  assert.equal(news.filter((row) => row.reviewStatus === "published").length, 348);
  assert.equal(news.filter((row) => row.reviewStatus === "pending").length, 222);

  const ids = new Set(news.map((row) => row.id));
  assert.equal(ids.size, news.length);
  const prepared = prepareImports(root);
  for (const row of [...published, bloomington, indianapolis]) {
    assert.ok(
      prepared.news.some((item) => item.id === row.id),
      row.id,
    );
  }
});

test("Dec 9 2026 desk sweep publishes confirmed crashes and queues the uncertain ones", () => {
  const news = JSON.parse(readFileSync(join(root, "data/crash-imports/news.json"), "utf8"));
  const byId = new Map(news.map((row) => [row.id, row]));

  const henderson = byId.get("news-93c7c308fb43ea7e");
  assert.equal(news[29].id, henderson.id);
  assert.equal(henderson.reviewStatus, "published");
  assert.equal(henderson.verified, true);
  assert.equal(henderson.outcome, "killed");
  assert.equal(henderson.severity, "critical");
  assert.equal(henderson.fatalities, 1);
  assert.equal(henderson.injured, 0);
  assert.equal(henderson.victimName, "Justin Adamson");
  assert.equal(henderson.victimAgeBand, "50–59");
  assert.equal(henderson.driverStatus, "at_scene");
  assert.equal(henderson.vehicleType, "pickup");
  assert.equal(henderson.city, "Henderson");
  assert.equal(henderson.occurredOn, "2026-12-08");
  assert.equal(henderson.latitude, 36.06061);
  assert.equal(henderson.longitude, -115.08524);
  assert.match(henderson.summary, /4:45 p\.m\./);
  assert.match(henderson.summary, /Ford F-150/);
  assert.match(henderson.context, /did not appear to have made contact/);
  assert.match(henderson.context, /Census Bureau/);
  assert.equal(henderson.sourceName, "KTNV");

  const virginiaBeach = byId.get("news-c67f614319c4a360");
  assert.equal(news[30].id, virginiaBeach.id);
  assert.equal(virginiaBeach.reviewStatus, "published");
  assert.equal(virginiaBeach.verified, true);
  assert.equal(virginiaBeach.outcome, "serious_injury");
  assert.equal(virginiaBeach.severity, "high");
  assert.equal(virginiaBeach.city, "Virginia Beach");
  assert.equal(virginiaBeach.occurredOn, "2026-12-07");
  assert.equal(virginiaBeach.latitude, 36.84259);
  assert.equal(virginiaBeach.longitude, -76.10944);
  assert.match(virginiaBeach.summary, /3800 block/);
  assert.match(virginiaBeach.summary, /5:10 p\.m\./);
  assert.match(virginiaBeach.context, /Census Bureau/);
  assert.equal(virginiaBeach.sourceName, "WAVY");

  const milwaukee = byId.get("news-f467aadc81309e42");
  assert.equal(news[31].id, milwaukee.id);
  assert.equal(milwaukee.reviewStatus, "published");
  assert.equal(milwaukee.verified, true);
  assert.equal(milwaukee.outcome, "killed");
  assert.equal(milwaukee.fatalities, 1);
  assert.equal(milwaukee.injured, 0);
  assert.equal(milwaukee.victimName, "Gregory Avery");
  assert.equal(milwaukee.severity, "critical");
  assert.equal(milwaukee.victimAgeBand, "50\u201359");
  assert.equal(milwaukee.driverStatus, "charged");
  assert.equal(milwaukee.vehicleType, "Toyota Tundra");
  assert.match(milwaukee.summary, /Dec\. 9/);
  assert.equal(milwaukee.crashType, "hit-and-run");
  assert.equal(milwaukee.city, "Milwaukee");
  assert.equal(milwaukee.occurredOn, "2026-12-07");
  assert.equal(milwaukee.latitude, 43.10312);
  assert.equal(milwaukee.longitude, -88.02029);
  assert.match(milwaukee.summary, /electric bike/);
  assert.match(milwaukee.summary, /sidewalk/);
  assert.match(milwaukee.context, /Census Bureau/);

  const lawton = byId.get("news-9c701d86cb1caf09");
  assert.equal(news[32].id, lawton.id);
  assert.equal(lawton.reviewStatus, "published");
  assert.equal(lawton.verified, true);
  assert.equal(lawton.outcome, "serious_injury");
  assert.equal(lawton.severity, "high");
  assert.equal(lawton.driverStatus, "charged");
  assert.equal(lawton.crashType, "hit-and-run");
  assert.equal(lawton.city, "Lawton");
  assert.equal(lawton.occurredOn, "2026-12-08");
  assert.equal(lawton.latitude, 34.56891);
  assert.equal(lawton.longitude, -98.4046);
  assert.match(lawton.summary, /6:15 a\.m\./);
  assert.match(lawton.context, /Census Bureau/);
  assert.equal(lawton.sourceName, "The Lawton Constitution");

  const upperAllen = byId.get("news-5a71de060e0081a9");
  assert.equal(news[33].id, upperAllen.id);
  assert.equal(upperAllen.reviewStatus, "published");
  assert.equal(upperAllen.verified, true);
  assert.equal(upperAllen.outcome, "serious_injury");
  assert.equal(upperAllen.severity, "high");
  assert.equal(upperAllen.crashType, "left-cross");
  assert.equal(upperAllen.vehicleType, "car");
  assert.equal(upperAllen.lighting, "dusk");
  assert.equal(upperAllen.city, "Upper Allen Township");
  assert.equal(upperAllen.occurredOn, "2026-12-08");
  assert.equal(upperAllen.latitude, 40.18947);
  assert.equal(upperAllen.longitude, -76.99937);
  assert.match(upperAllen.summary, /4:48 p\.m\./);
  assert.match(upperAllen.context, /WHP/);
  assert.match(upperAllen.context, /Mechanicsburg/);
  assert.equal(upperAllen.sourceName, "WGAL");

  const everett = byId.get("news-054d2602e8fb877b");
  assert.equal(news[34].id, everett.id);
  assert.equal(everett.reviewStatus, "published");
  assert.equal(everett.verified, true);
  assert.equal(everett.outcome, "serious_injury");
  assert.equal(everett.city, "Everett");
  assert.equal(everett.stateCode, "MA");
  assert.equal(everett.occurredOn, "2026-12-08");
  assert.equal(everett.latitude, 42.3969);
  assert.equal(everett.longitude, -71.06487);
  assert.match(everett.summary, /Encore/);
  assert.match(everett.context, /1 Broadway/);
  assert.equal(everett.sourceName, "WHDH");

  const perez = byId.get("news-bbb955b20b0df56f");
  assert.equal(news[35].id, perez.id);
  assert.equal(perez.reviewStatus, "published");
  assert.equal(perez.verified, true);
  assert.equal(perez.outcome, "killed");
  assert.equal(perez.fatalities, 1);
  assert.equal(perez.injured, 0);
  assert.equal(perez.victimName, "Arael Perez Rodas");
  assert.equal(perez.victimAgeBand, "40\u201349");
  assert.equal(perez.city, "Bakersfield");
  assert.equal(perez.occurredOn, "2026-10-24");
  assert.equal(perez.latitude, 35.33951);
  assert.equal(perez.longitude, -119.0053);
  assert.match(perez.summary, /Oct\. 26/);
  assert.match(perez.context, /12:05 a\.m\./);
  assert.match(perez.context, /Census Bureau/);

  const lambeth = byId.get("news-85d362e09199e6f3");
  assert.equal(news[36].id, lambeth.id);
  assert.equal(lambeth.reviewStatus, "published");
  assert.equal(lambeth.verified, true);
  assert.equal(lambeth.outcome, "killed");
  assert.equal(lambeth.victimName, "William Dean Lambeth");
  assert.equal(lambeth.victimAgeBand, "30\u201339");
  assert.equal(lambeth.city, "Bakersfield");
  assert.equal(lambeth.occurredOn, "2026-10-23");
  assert.equal(lambeth.latitude, 35.40487);
  assert.equal(lambeth.longitude, -118.97641);
  assert.match(lambeth.summary, /electric bicycle/);
  assert.match(lambeth.summary, /Nov\. 4/);
  assert.match(lambeth.context, /electronic bike/);
  assert.match(lambeth.context, /Perez Rodas/);

  const redding = byId.get("news-7149193b3558dfb4");
  assert.equal(news[37].id, redding.id);
  assert.equal(redding.reviewStatus, "pending");
  assert.equal(redding.verified, false);
  assert.equal(redding.outcome, "serious_injury");
  assert.equal(redding.city, "Redding");
  assert.equal(redding.occurredOn, "2026-12-07");
  assert.equal(redding.helmet, "no");
  assert.equal(redding.latitude, 40.60537);
  assert.equal(redding.longitude, -122.37594);
  assert.match(redding.context, /^Pending because KRCR says the extent of the injuries is unknown/);
  assert.match(redding.context, /Churn Creek Road/);

  const thatcher = byId.get("news-caa8e1572429d25b");
  assert.equal(news[38].id, thatcher.id);
  assert.equal(thatcher.reviewStatus, "pending");
  assert.equal(thatcher.verified, false);
  assert.equal(thatcher.city, "Thatcher");
  assert.equal(thatcher.occurredOn, "2026-12-08");
  assert.equal(thatcher.latitude, 32.84923);
  assert.equal(thatcher.longitude, -109.75925);
  assert.match(thatcher.context, /^Pending because the notice does not state an injury/);
  assert.match(thatcher.context, /vehicle accident/);
  assert.match(thatcher.context, /OpenStreetMap town point/);

  const lancaster = byId.get("news-0bae45f7603d815a");
  assert.equal(news[39].id, lancaster.id);
  assert.equal(lancaster.reviewStatus, "pending");
  assert.equal(lancaster.verified, false);
  assert.equal(lancaster.outcome, "serious_injury");
  assert.equal(lancaster.severity, "high");
  assert.equal(lancaster.driverStatus, "charged");
  assert.equal(lancaster.crashType, "hit-and-run");
  assert.equal(lancaster.city, "Lancaster");
  assert.equal(lancaster.occurredOn, "2026-12-05");
  assert.equal(lancaster.latitude, 40.02513);
  assert.equal(lancaster.longitude, -76.31767);
  assert.match(lancaster.summary, /Terry George Jr\./);
  assert.match(lancaster.summary, /motorized bike/);
  assert.match(lancaster.context, /^Pending because police described a motorized bike/);

  const poughkeepsie = byId.get("news-e84f9b6ad45441be");
  assert.equal(news[40].id, poughkeepsie.id);
  assert.equal(poughkeepsie.reviewStatus, "pending");
  assert.equal(poughkeepsie.verified, false);
  assert.equal(poughkeepsie.victimName, null);
  assert.equal(poughkeepsie.victimAgeBand, null);
  assert.equal(poughkeepsie.city, "Poughkeepsie");
  assert.equal(poughkeepsie.occurredOn, "2026-12-08");
  assert.equal(poughkeepsie.latitude, 41.70705);
  assert.equal(poughkeepsie.longitude, -73.92764);
  assert.match(poughkeepsie.summary, /55 Mansion Street/);
  assert.match(poughkeepsie.context, /^Pending because the only account is a CrimeRadar transcription/);
  assert.match(poughkeepsie.context, /does not give an age/);
  assert.equal(poughkeepsie.sourceName, "CrimeRadar");

  const miami = byId.get("news-528b7874bf646d7a");
  assert.equal(news[41].id, miami.id);
  assert.equal(miami.reviewStatus, "pending");
  assert.equal(miami.verified, false);
  assert.equal(miami.vehicleType, "pickup");
  assert.equal(miami.city, "Miami");
  assert.equal(miami.occurredOn, "2026-12-09");
  assert.equal(miami.latitude, 25.76859);
  assert.equal(miami.longitude, -80.21787);
  assert.match(miami.context, /does not state an injury/);
  assert.match(miami.context, /11:42 UTC/);

  const valatie = byId.get("news-3a55bc7b84b6616e");
  assert.equal(news[42].id, valatie.id);
  assert.equal(valatie.reviewStatus, "pending");
  assert.equal(valatie.verified, false);
  assert.equal(valatie.vehicleType, "SUV");
  assert.equal(valatie.city, "Valatie");
  assert.equal(valatie.occurredOn, "2026-12-08");
  assert.equal(valatie.latitude, 42.45485);
  assert.equal(valatie.longitude, -73.69543);
  assert.match(valatie.summary, /Kinderhook Extra Mart/);
  assert.match(valatie.context, /Maple Lane and Route 28/);
  assert.match(valatie.context, /Census Bureau/);

  const syracuse = byId.get("news-9855b38c75e308c3");
  assert.equal(news[43].id, syracuse.id);
  assert.equal(syracuse.reviewStatus, "pending");
  assert.equal(syracuse.verified, false);
  assert.equal(syracuse.vehicleType, "pickup");
  assert.equal(syracuse.city, "Syracuse");
  assert.equal(syracuse.occurredOn, "2026-12-08");
  assert.equal(syracuse.latitude, 43.06403);
  assert.equal(syracuse.longitude, -76.14335);
  assert.match(syracuse.summary, /mirror/);
  assert.match(syracuse.context, /^Pending because the only account is a CrimeRadar transcription/);

  const bloomington = byId.get("news-c6c08ab6ef240340");
  assert.equal(bloomington.reviewStatus, "published");
  assert.equal(bloomington.verified, true);
  assert.equal(bloomington.victimName, "Landen D. Huffman");
  assert.equal(bloomington.victimAgeBand, "20\u201329");
  assert.equal(bloomington.vehicleType, "car");
  assert.equal(bloomington.outcome, "killed");
  assert.equal(bloomington.occurredOn, "2026-12-07");
  assert.match(bloomington.summary, /electric bicycle/);
  assert.match(bloomington.summary, /8:52 p\.m\./);
  assert.match(bloomington.context, /WGLT still calls it a motorized bicycle/);
  assert.equal(
    bloomington.sourceUrl,
    "https://www.25newsnow.com/2026/12/08/1-dead-after-crash-involving-motorized-bicycle-rural-bloomington/",
  );

  const filed = [
    henderson,
    virginiaBeach,
    milwaukee,
    lawton,
    upperAllen,
    everett,
    perez,
    lambeth,
    redding,
    thatcher,
    lancaster,
    poughkeepsie,
    miami,
    valatie,
    syracuse,
    bloomington,
  ];
  assert.equal(news.filter((row) => row.victimName === "Arael Perez Rodas").length, 1);
  assert.equal(news.filter((row) => row.victimName === "William Dean Lambeth").length, 1);
  assert.equal(news.filter((row) => row.victimName === "Landen D. Huffman").length, 1);
  assert.equal(news.filter((row) => row.reviewStatus === "published").length, 348);
  assert.equal(news.filter((row) => row.reviewStatus === "pending").length, 222);
  assert.equal(news.length, 570);
  const ids = new Set(news.map((row) => row.id));
  assert.equal(ids.size, news.length);
  const prepared = prepareImports(root);
  for (const row of filed) {
    assert.ok(
      prepared.news.some((item) => item.id === row.id),
      row.id,
    );
  }
});

test("Dec 10 2026 desk sweep publishes confirmed crashes and queues the San Clemente injury", () => {
  const news = JSON.parse(readFileSync(join(root, "data/crash-imports/news.json"), "utf8"));
  const byId = new Map(news.map((row) => [row.id, row]));

  const gibsonton = byId.get("news-80458477f50df073");
  assert.equal(news[24].id, gibsonton.id);
  assert.equal(gibsonton.reviewStatus, "published");
  assert.equal(gibsonton.verified, true);
  assert.equal(gibsonton.outcome, "killed");
  assert.equal(gibsonton.severity, "critical");
  assert.equal(gibsonton.fatalities, 1);
  assert.equal(gibsonton.injured, 0);
  assert.equal(gibsonton.victimName, null);
  assert.equal(gibsonton.victimAgeBand, "50\u201359");
  assert.equal(gibsonton.driverStatus, "unknown");
  assert.equal(gibsonton.vehicleType, "Honda Accord");
  assert.equal(gibsonton.crashType, "other");
  assert.equal(gibsonton.lighting, "dark");
  assert.equal(gibsonton.city, "Gibsonton");
  assert.equal(gibsonton.stateCode, "FL");
  assert.equal(gibsonton.occurredOn, "2026-12-09");
  assert.equal(gibsonton.locationPrecision, "town");
  assert.equal(gibsonton.latitude, 27.84979);
  assert.equal(gibsonton.longitude, -82.38175);
  assert.match(gibsonton.summary, /5:12 a\.m\./);
  assert.match(gibsonton.summary, /Powell Road/);
  assert.match(gibsonton.summary, /51-year-old Ruskin man/);
  assert.match(gibsonton.context, /OpenStreetMap town point/);
  assert.match(gibsonton.context, /Nov\. 7/);
  assert.equal(gibsonton.sourceName, "St. Pete Now");
  assert.equal(
    gibsonton.sourceUrl,
    "https://stpetenow.com/fhp-us-41-powell-road-bicyclist-crash/",
  );

  const earlierGibsonton = byId.get("news-29e3e38ab745a5a8");
  assert.equal(earlierGibsonton.occurredOn, "2026-11-07");
  assert.equal(earlierGibsonton.outcome, "killed");
  assert.notEqual(earlierGibsonton.id, gibsonton.id);

  const lincoln = byId.get("news-47b02696bec075e5");
  assert.equal(news[25].id, lincoln.id);
  assert.equal(lincoln.reviewStatus, "published");
  assert.equal(lincoln.verified, true);
  assert.equal(lincoln.outcome, "serious_injury");
  assert.equal(lincoln.severity, "low");
  assert.equal(lincoln.fatalities, 0);
  assert.equal(lincoln.injured, 1);
  assert.equal(lincoln.victimName, null);
  assert.equal(lincoln.victimAgeBand, "10\u201319");
  assert.equal(lincoln.driverStatus, "at_scene");
  assert.equal(lincoln.vehicleType, "Honda HR-V");
  assert.equal(lincoln.crashType, "left-cross");
  assert.equal(lincoln.lighting, "dark");
  assert.equal(lincoln.city, "Lincoln");
  assert.equal(lincoln.stateCode, "NE");
  assert.equal(lincoln.occurredOn, "2026-12-09");
  assert.equal(lincoln.latitude, 40.80889);
  assert.equal(lincoln.longitude, -96.70778);
  assert.match(lincoln.summary, /7:48 p\.m\./);
  assert.match(lincoln.summary, /minor injuries/);
  assert.match(lincoln.context, /36th and Vine/);
  assert.match(lincoln.context, /OpenStreetMap town point/);
  assert.equal(lincoln.sourceName, "KLIN");

  const princeton = byId.get("news-baf6ef3a57341d1f");
  assert.equal(news[26].id, princeton.id);
  assert.equal(princeton.reviewStatus, "published");
  assert.equal(princeton.verified, true);
  assert.equal(princeton.outcome, "killed");
  assert.equal(princeton.severity, "critical");
  assert.equal(princeton.fatalities, 1);
  assert.equal(princeton.injured, 0);
  assert.equal(princeton.victimName, "Olivia King");
  assert.equal(princeton.driverStatus, "at_scene");
  assert.equal(princeton.vehicleType, "car");
  assert.equal(princeton.city, "Princeton");
  assert.equal(princeton.stateCode, "IN");
  assert.equal(princeton.occurredOn, "2026-12-09");
  assert.equal(princeton.latitude, 38.35544);
  assert.equal(princeton.longitude, -87.5678);
  assert.match(princeton.summary, /5:07 a\.m\./);
  assert.match(princeton.summary, /Richland Creek/);
  assert.match(princeton.summary, /critical condition/);
  assert.match(princeton.context, /e-bike versus bicycle/);
  assert.match(princeton.context, /OpenStreetMap town point for Princeton, Indiana/);
  assert.equal(princeton.sourceName, "WFIE");

  const rojas = byId.get("news-4ed31fbf35d5fe98");
  assert.equal(news[27].id, rojas.id);
  assert.equal(rojas.reviewStatus, "published");
  assert.equal(rojas.verified, true);
  assert.equal(rojas.outcome, "killed");
  assert.equal(rojas.severity, "critical");
  assert.equal(rojas.fatalities, 1);
  assert.equal(rojas.injured, 0);
  assert.equal(rojas.victimName, "Gilbert Beauperthuy-Rojas");
  assert.equal(rojas.victimAgeBand, "60\u201369");
  assert.equal(rojas.crashType, "hit-from-behind");
  assert.equal(rojas.driverStatus, "at_scene");
  assert.equal(rojas.vehicleType, "SUV");
  assert.equal(rojas.lighting, "daylight");
  assert.equal(rojas.city, "Miami");
  assert.equal(rojas.stateCode, "FL");
  assert.equal(rojas.occurredOn, "2026-08-29");
  assert.equal(rojas.latitude, 25.77416);
  assert.equal(rojas.longitude, -80.1936);
  assert.match(rojas.summary, /Dec\. 8, 2026/);
  assert.match(rojas.summary, /improper lane change/);
  assert.match(rojas.context, /Key Biscayne/);
  assert.match(rojas.context, /OpenStreetMap town point/);
  assert.equal(rojas.sourceName, "Islander News");
  assert.equal(
    news.filter((row) => row.victimName === "Gilbert Beauperthuy-Rojas").length,
    1,
  );
  assert.equal(
    news.filter((row) => row.occurredOn === "2026-08-29" && /Rickenbacker/.test(row.summary)).length,
    1,
  );

  const sanClemente = byId.get("news-af5679488fc2f0c7");
  assert.equal(news[28].id, sanClemente.id);
  assert.equal(sanClemente.reviewStatus, "pending");
  assert.equal(sanClemente.verified, false);
  assert.equal(sanClemente.outcome, "serious_injury");
  assert.equal(sanClemente.severity, "high");
  assert.equal(sanClemente.fatalities, 0);
  assert.equal(sanClemente.injured, 1);
  assert.equal(sanClemente.victimName, null);
  assert.equal(sanClemente.driverStatus, "unknown");
  assert.equal(sanClemente.vehicleType, "SUV");
  assert.equal(sanClemente.lighting, "daylight");
  assert.equal(sanClemente.city, "San Clemente");
  assert.equal(sanClemente.stateCode, "CA");
  assert.equal(sanClemente.occurredOn, "2026-12-09");
  assert.equal(sanClemente.latitude, 33.42703);
  assert.equal(sanClemente.longitude, -117.61242);
  assert.match(sanClemente.summary, /10:01 a\.m\./);
  assert.match(sanClemente.summary, /Camino De Estrella/);
  assert.match(sanClemente.context, /^Pending because the injury is not stated/);
  assert.match(sanClemente.context, /OpenStreetMap town point/);
  assert.equal(sanClemente.sourceName, "Patch");

  const filed = [gibsonton, lincoln, princeton, rojas, sanClemente];
  assert.equal(filed.filter((row) => row.reviewStatus === "published").length, 4);
  assert.equal(filed.filter((row) => row.reviewStatus === "pending").length, 1);
  assert.ok(filed.every((row) => row.ingestSource === "news" && row.datePrecision === "day"));
  assert.ok(filed.every((row) => row.locationPrecision === "town"));
  assert.equal(news.filter((row) => row.reviewStatus === "published").length, 348);
  assert.equal(news.filter((row) => row.reviewStatus === "pending").length, 222);
  assert.equal(news.length, 570);
  const ids = new Set(news.map((row) => row.id));
  assert.equal(ids.size, news.length);
  const prepared = prepareImports(root);
  for (const row of filed) {
    assert.ok(
      prepared.news.some((item) => item.id === row.id),
      row.id,
    );
  }
});

test("Dec 11 2026 desk sweep publishes the Conway and Oakland deaths and three injuries", () => {
  const news = JSON.parse(readFileSync(join(root, "data/crash-imports/news.json"), "utf8"));
  const byId = new Map(news.map((row) => [row.id, row]));

  const oakland = byId.get("news-6b1e750812b554e9");
  assert.equal(news[19].id, oakland.id);
  assert.equal(oakland.reviewStatus, "published");
  assert.equal(oakland.verified, true);
  assert.equal(oakland.outcome, "killed");
  assert.equal(oakland.severity, "critical");
  assert.equal(oakland.fatalities, 1);
  assert.equal(oakland.injured, 0);
  assert.equal(oakland.victimName, null);
  assert.equal(oakland.victimAgeBand, "50\u201359");
  assert.equal(oakland.driverStatus, "at_scene");
  assert.equal(oakland.vehicleType, "car");
  assert.equal(oakland.crashType, "other");
  assert.equal(oakland.lighting, "daylight");
  assert.equal(oakland.city, "Oakland");
  assert.equal(oakland.stateCode, "CA");
  assert.equal(oakland.occurredOn, "2026-12-10");
  assert.equal(oakland.locationPrecision, "town");
  assert.equal(oakland.latitude, 37.84375);
  assert.equal(oakland.longitude, -122.19591);
  assert.match(oakland.summary, /7:45 a\.m\./);
  assert.match(oakland.summary, /7000 block/);
  assert.match(oakland.summary, /not released/);
  assert.match(oakland.context, /OpenStreetMap point for 7000 Skyline Boulevard/);
  assert.equal(oakland.sourceName, "East Bay Times");
  assert.equal(
    oakland.sourceUrl,
    "https://www.eastbaytimes.com/2026/12/10/bicyclist-killed-in-oakland-hills-collision/",
  );

  const hackett = byId.get("news-092200f440a7c873");
  assert.equal(news[20].id, hackett.id);
  assert.equal(hackett.reviewStatus, "published");
  assert.equal(hackett.verified, true);
  assert.equal(hackett.outcome, "killed");
  assert.equal(hackett.severity, "critical");
  assert.equal(hackett.fatalities, 1);
  assert.equal(hackett.injured, 0);
  assert.equal(hackett.victimName, "Darrin Hackett");
  assert.equal(hackett.victimAgeBand, "30\u201339");
  assert.equal(hackett.driverStatus, "charged");
  assert.equal(hackett.vehicleType, "box truck");
  assert.equal(hackett.crashType, "hit-and-run");
  assert.equal(hackett.lighting, "daylight");
  assert.equal(hackett.city, "Conway");
  assert.equal(hackett.stateCode, "SC");
  assert.equal(hackett.occurredOn, "2026-12-09");
  assert.equal(hackett.latitude, 33.836);
  assert.equal(hackett.longitude, -79.04781);
  assert.match(hackett.summary, /9:21 a\.m\./);
  assert.match(hackett.summary, /Joseph Samuel Smith, 45/);
  assert.match(hackett.context, /U\.S\. Business 501/);
  assert.match(hackett.context, /OpenStreetMap town point/);
  assert.equal(hackett.sourceName, "WMBF");
  assert.equal(
    news.filter((row) => row.victimName === "Darrin Hackett").length,
    1,
  );

  const hayward = byId.get("news-7291d94453fd15ac");
  assert.equal(news[21].id, hayward.id);
  assert.equal(hayward.reviewStatus, "published");
  assert.equal(hayward.verified, true);
  assert.equal(hayward.outcome, "serious_injury");
  assert.equal(hayward.severity, "high");
  assert.equal(hayward.fatalities, 0);
  assert.equal(hayward.injured, 1);
  assert.equal(hayward.victimName, null);
  assert.equal(hayward.driverStatus, "unknown");
  assert.equal(hayward.vehicleType, "SUV");
  assert.equal(hayward.city, "Hayward");
  assert.equal(hayward.stateCode, "CA");
  assert.equal(hayward.occurredOn, "2026-12-10");
  assert.equal(hayward.latitude, 37.67618);
  assert.equal(hayward.longitude, -122.09365);
  assert.match(hayward.summary, /8:40 p\.m\./);
  assert.match(hayward.summary, /696 block/);
  assert.match(hayward.context, /Nov\. 24 Hayward death/);
  assert.equal(hayward.sourceName, "Pacific Attorney Group");
  assert.notEqual(hayward.id, "news-5859fb548199f370");

  const elkhart = byId.get("news-4d3cb95b29d05cfb");
  assert.equal(news[22].id, elkhart.id);
  assert.equal(elkhart.reviewStatus, "published");
  assert.equal(elkhart.verified, true);
  assert.equal(elkhart.outcome, "serious_injury");
  assert.equal(elkhart.severity, "critical");
  assert.equal(elkhart.fatalities, 0);
  assert.equal(elkhart.injured, 1);
  assert.equal(elkhart.victimName, null);
  assert.equal(elkhart.victimAgeBand, "40\u201349");
  assert.equal(elkhart.vehicleType, "Nissan Altima");
  assert.equal(elkhart.city, "Elkhart County");
  assert.equal(elkhart.stateCode, "IN");
  assert.equal(elkhart.region, "Midwest");
  assert.equal(elkhart.occurredOn, "2026-12-10");
  assert.equal(elkhart.latitude, 41.44272);
  assert.equal(elkhart.longitude, -86.04479);
  assert.match(elkhart.summary, /2:15 p\.m\./);
  assert.match(elkhart.summary, /County Road 100/);
  assert.match(elkhart.context, /right of way/);
  assert.equal(elkhart.sourceName, "WNDU");

  const berkeley = byId.get("news-4b0084c30e6ddf1b");
  assert.equal(news[23].id, berkeley.id);
  assert.equal(berkeley.reviewStatus, "published");
  assert.equal(berkeley.verified, true);
  assert.equal(berkeley.outcome, "serious_injury");
  assert.equal(berkeley.severity, "high");
  assert.equal(berkeley.fatalities, 0);
  assert.equal(berkeley.injured, 1);
  assert.equal(berkeley.victimName, null);
  assert.equal(berkeley.vehicleType, "SUV");
  assert.equal(berkeley.city, "Daniel Island");
  assert.equal(berkeley.stateCode, "SC");
  assert.equal(berkeley.occurredOn, "2026-12-09");
  assert.equal(berkeley.latitude, 32.87268);
  assert.equal(berkeley.longitude, -79.9251);
  assert.match(berkeley.summary, /shortly before 8 p\.m\./);
  assert.match(berkeley.summary, /extent of the injuries is unknown/);
  assert.match(berkeley.context, /Silas Kakuk/);
  assert.match(berkeley.context, /OpenStreetMap point for Andrew Lane/);
  assert.equal(berkeley.sourceName, "ABC News 4");

  const filed = [oakland, hackett, hayward, elkhart, berkeley];
  assert.equal(filed.filter((row) => row.reviewStatus === "published").length, 5);
  assert.ok(filed.every((row) => row.ingestSource === "news" && row.verified === true));
  assert.ok(filed.every((row) => row.datePrecision === "day" && row.locationPrecision === "town"));
  assert.equal(news.filter((row) => row.reviewStatus === "published").length, 348);
  assert.equal(news.filter((row) => row.reviewStatus === "pending").length, 222);
  assert.equal(news.length, 570);
  const ids = new Set(news.map((row) => row.id));
  assert.equal(ids.size, news.length);
  const prepared = prepareImports(root);
  for (const row of filed) {
    assert.ok(
      prepared.news.some((item) => item.id === row.id),
      row.id,
    );
  }
});

test("Dec 12 2026 desk sweep publishes confirmed crashes and queues the undated and unlocated ones", () => {
  const news = JSON.parse(readFileSync(join(root, "data/crash-imports/news.json"), "utf8"));
  const byId = new Map(news.map((row) => [row.id, row]));

  const vegas = byId.get("news-e71b82fc1ca72b0b");
  assert.equal(news[5].id, vegas.id);
  assert.equal(vegas.reviewStatus, "published");
  assert.equal(vegas.verified, true);
  assert.equal(vegas.outcome, "killed");
  assert.equal(vegas.severity, "critical");
  assert.equal(vegas.fatalities, 1);
  assert.equal(vegas.injured, 0);
  assert.equal(vegas.victimName, null);
  assert.equal(vegas.driverStatus, "at_scene");
  assert.equal(vegas.vehicleType, "pickup");
  assert.equal(vegas.roadwayType, "South Durango Drive");
  assert.equal(vegas.lighting, "daylight");
  assert.equal(vegas.city, "Las Vegas");
  assert.equal(vegas.stateCode, "NV");
  assert.equal(vegas.occurredOn, "2026-12-11");
  assert.equal(vegas.latitude, 36.07038);
  assert.equal(vegas.longitude, -115.27941);
  assert.match(vegas.summary, /9:23 a\.m\./);
  assert.match(vegas.summary, /not released/);
  assert.match(vegas.context, /Sunset Road/);
  assert.equal(vegas.sourceName, "FOX5 Las Vegas");

  const fortMyers = byId.get("news-858daa6eaccca70e");
  assert.equal(news[6].id, fortMyers.id);
  assert.equal(fortMyers.reviewStatus, "published");
  assert.equal(fortMyers.verified, true);
  assert.equal(fortMyers.outcome, "killed");
  assert.equal(fortMyers.fatalities, 1);
  assert.equal(fortMyers.victimName, null);
  assert.equal(fortMyers.city, "Fort Myers");
  assert.equal(fortMyers.stateCode, "FL");
  assert.equal(fortMyers.occurredOn, "2026-12-11");
  assert.equal(fortMyers.lighting, "daylight");
  assert.match(fortMyers.summary, /1:30 p\.m\./);
  assert.match(fortMyers.summary, /four vehicles/);
  assert.match(fortMyers.context, /SR 844/);
  assert.equal(fortMyers.sourceName, "WINK");

  const lanier = byId.get("news-0830b1d37ee646a0");
  assert.equal(news[7].id, lanier.id);
  assert.equal(lanier.reviewStatus, "published");
  assert.equal(lanier.verified, true);
  assert.equal(lanier.outcome, "killed");
  assert.equal(lanier.victimName, "Benjamin Lanier");
  assert.equal(lanier.victimAgeBand, "10\u201319");
  assert.equal(lanier.vehicleType, "Ford pickup");
  assert.equal(lanier.crashType, "intersection");
  assert.equal(lanier.policeReportId, "261210IC0172");
  assert.equal(lanier.city, "Anza");
  assert.equal(lanier.stateCode, "CA");
  assert.equal(lanier.occurredOn, "2026-12-10");
  assert.match(lanier.summary, /5:07 p\.m\./);
  assert.match(lanier.summary, /3:35 p\.m\./);
  assert.match(lanier.context, /2026-09215/);
  assert.equal(lanier.sourceName, "KESQ");

  const tulsa = byId.get("news-f2d93214e3ed89bd");
  assert.equal(news[8].id, tulsa.id);
  assert.equal(tulsa.reviewStatus, "published");
  assert.equal(tulsa.outcome, "serious_injury");
  assert.equal(tulsa.severity, "critical");
  assert.equal(tulsa.fatalities, 0);
  assert.equal(tulsa.injured, 1);
  assert.equal(tulsa.victimName, null);
  assert.equal(tulsa.vehicleType, "SUV");
  assert.equal(tulsa.lighting, "dark");
  assert.equal(tulsa.city, "Tulsa");
  assert.equal(tulsa.stateCode, "OK");
  assert.equal(tulsa.occurredOn, "2026-12-10");
  assert.match(tulsa.summary, /7:20 a\.m\./);
  assert.match(tulsa.context, /8100 East Skelly Drive/);
  assert.equal(tulsa.sourceName, "KRMG");

  const montgomery = byId.get("news-2d1079b3978dff37");
  assert.equal(news[9].id, montgomery.id);
  assert.equal(montgomery.reviewStatus, "published");
  assert.equal(montgomery.outcome, "serious_injury");
  assert.equal(montgomery.severity, "critical");
  assert.equal(montgomery.victimName, null);
  assert.equal(montgomery.city, "Montgomery");
  assert.equal(montgomery.stateCode, "AL");
  assert.equal(montgomery.occurredOn, "2026-12-10");
  assert.match(montgomery.summary, /3:10 p\.m\./);
  assert.match(montgomery.summary, /life-threatening/);
  assert.equal(montgomery.sourceName, "WSFA");

  const bridgeport = byId.get("news-11690823d85aa502");
  assert.equal(news[10].id, bridgeport.id);
  assert.equal(bridgeport.reviewStatus, "published");
  assert.equal(bridgeport.outcome, "serious_injury");
  assert.equal(bridgeport.severity, "moderate");
  assert.equal(bridgeport.victimName, null);
  assert.equal(bridgeport.city, "Bridgeport");
  assert.equal(bridgeport.stateCode, "CT");
  assert.equal(bridgeport.occurredOn, "2026-12-10");
  assert.match(bridgeport.summary, /3:15 p\.m\./);
  assert.match(bridgeport.context, /pedestrian/);
  assert.equal(bridgeport.sourceName, "Connecticut Post");

  const springfield = byId.get("news-bd5180788f72eeda");
  assert.equal(news[11].id, springfield.id);
  assert.equal(springfield.reviewStatus, "published");
  assert.equal(springfield.outcome, "serious_injury");
  assert.equal(springfield.severity, "high");
  assert.equal(springfield.lighting, "dusk");
  assert.equal(springfield.city, "Springfield");
  assert.equal(springfield.stateCode, "MA");
  assert.equal(springfield.occurredOn, "2026-12-09");
  assert.match(springfield.summary, /4:45 p\.m\./);
  assert.match(springfield.summary, /Roman Sequeira/);
  assert.equal(springfield.sourceName, "WWLP");
  assert.notEqual(springfield.id, "news-721134ec4bd5cfae");

  const dublin = byId.get("news-346d01ab4757b574");
  assert.equal(news[12].id, dublin.id);
  assert.equal(dublin.reviewStatus, "published");
  assert.equal(dublin.injured, 2);
  assert.equal(dublin.fatalities, 0);
  assert.equal(dublin.victimName, null);
  assert.equal(dublin.victimAgeBand, "10\u201319");
  assert.equal(dublin.city, "Dublin");
  assert.equal(dublin.stateCode, "CA");
  assert.equal(dublin.occurredOn, "2026-12-09");
  assert.match(dublin.summary, /16/);
  assert.match(dublin.summary, /17/);
  assert.equal(dublin.sourceName, "Pleasanton Weekly");

  const arlington = byId.get("news-3d9fa58312c0ae2b");
  assert.equal(news[13].id, arlington.id);
  assert.equal(arlington.reviewStatus, "published");
  assert.equal(arlington.severity, "low");
  assert.equal(arlington.crashType, "right-hook");
  assert.equal(arlington.vehicleType, "Tesla");
  assert.equal(arlington.lighting, "dark");
  assert.equal(arlington.city, "Arlington");
  assert.equal(arlington.stateCode, "VA");
  assert.equal(arlington.occurredOn, "2026-12-09");
  assert.match(arlington.summary, /6:59 p\.m\./);
  assert.match(arlington.summary, /Nicholas Filbert/);
  assert.equal(arlington.sourceName, "ARLnow");
  assert.notEqual(arlington.id, "news-e38d3d84143dcb10");

  const nunez = byId.get("news-051b646752a227b2");
  assert.equal(news[14].id, nunez.id);
  assert.equal(nunez.reviewStatus, "published");
  assert.equal(nunez.outcome, "killed");
  assert.equal(nunez.victimName, "Robert Calvo Nunez");
  assert.equal(nunez.victimAgeBand, "20\u201329");
  assert.equal(nunez.city, "Louisville");
  assert.equal(nunez.stateCode, "KY");
  assert.equal(nunez.occurredOn, "2026-11-12");
  assert.equal(nunez.lighting, "daylight");
  assert.match(nunez.summary, /Nov\. 26/);
  assert.match(nunez.context, /Cristina Feliciano/);
  assert.equal(nunez.sourceName, "WLKY");
  assert.equal(news.filter((row) => row.victimName === "Robert Calvo Nunez").length, 1);

  const lamproe = byId.get("news-190fb2ffe15a170d");
  assert.equal(news[15].id, lamproe.id);
  assert.equal(lamproe.reviewStatus, "published");
  assert.equal(lamproe.outcome, "killed");
  assert.equal(lamproe.victimName, "Johney Lamproe");
  assert.equal(lamproe.victimAgeBand, "40\u201349");
  assert.equal(lamproe.vehicleType, "Jeep Cherokee");
  assert.equal(lamproe.lighting, "dark");
  assert.equal(lamproe.city, "Hogeye");
  assert.equal(lamproe.stateCode, "AR");
  assert.equal(lamproe.occurredOn, "2026-09-02");
  assert.match(lamproe.summary, /9:34 p\.m\./);
  assert.match(lamproe.summary, /Lydia Robbins/);
  assert.equal(lamproe.sourceName, "Northwest Arkansas Democrat-Gazette");

  const seligman = byId.get("news-39b42549f60c3ba7");
  assert.equal(news[16].id, seligman.id);
  assert.equal(seligman.reviewStatus, "published");
  assert.equal(seligman.outcome, "killed");
  assert.equal(seligman.victimName, "Kevin Michael Lamere-O'Dell");
  assert.equal(seligman.victimAgeBand, "20\u201329");
  assert.equal(seligman.crashType, "hit-and-run");
  assert.equal(seligman.driverStatus, "fled");
  assert.equal(seligman.policeReportId, "I26060912");
  assert.equal(seligman.city, "Seligman");
  assert.equal(seligman.stateCode, "AZ");
  assert.equal(seligman.occurredOn, "2026-10-02");
  assert.match(seligman.summary, /8:38 p\.m\./);
  assert.equal(seligman.sourceName, "AZFamily");

  const fallRiver = byId.get("news-d2737ed3cfae3a63");
  assert.equal(news[17].id, fallRiver.id);
  assert.equal(fallRiver.reviewStatus, "pending");
  assert.equal(fallRiver.verified, false);
  assert.equal(fallRiver.datePrecision, "published");
  assert.equal(fallRiver.occurredOn, "2026-12-09");
  assert.equal(fallRiver.victimAgeBand, "10\u201319");
  assert.equal(fallRiver.city, "Fall River");
  assert.equal(fallRiver.stateCode, "MA");
  assert.match(fallRiver.context, /^Pending because the crash date is not stated/);
  assert.equal(fallRiver.sourceName, "WJAR");

  const oday = byId.get("news-65842c89a1561dc1");
  assert.equal(news[18].id, oday.id);
  assert.equal(oday.reviewStatus, "pending");
  assert.equal(oday.verified, false);
  assert.equal(oday.victimName, "Ken O'Day");
  assert.equal(oday.occurredOn, "2024-07-04");
  assert.equal(oday.city, "Ridgefield");
  assert.equal(oday.stateCode, "WA");
  assert.equal(oday.driverStatus, "charged");
  assert.match(oday.context, /^Pending because the crash street is not stated/);
  assert.equal(oday.sourceName, "Camas-Washougal Post-Record");

  const boxer = byId.get("news-e4ab6a5bf59d7ab3");
  assert.equal(boxer.victimName, "Josh Boxer");
  assert.equal(boxer.occurredOn, "2026-12-01");
  assert.equal(boxer.reviewStatus, "published");
  assert.match(boxer.summary, /Josh Boxer/);
  assert.equal(news.filter((row) => row.victimName === "Josh Boxer").length, 1);

  const king = byId.get("news-baf6ef3a57341d1f");
  assert.equal(king.victimName, "Olivia King");
  assert.equal(king.outcome, "killed");
  assert.equal(king.fatalities, 1);
  assert.equal(king.injured, 0);
  assert.equal(king.occurredOn, "2026-12-09");
  assert.match(king.summary, /life support/);
  assert.match(king.summary, /organs were donated/);
  assert.equal(news.filter((row) => row.victimName === "Olivia King").length, 1);

  const jacksonville = byId.get("news-453d604dd28a9158");
  assert.equal(jacksonville.outcome, "killed");
  assert.equal(jacksonville.victimName, null);
  assert.match(jacksonville.context, /person of interest/);
  assert.match(jacksonville.summary, /not released/);

  const rojas = byId.get("news-4ed31fbf35d5fe98");
  assert.equal(rojas.victimName, "Gilbert Beauperthuy-Rojas");
  assert.equal(rojas.vehicleType, "SUV");
  assert.equal(rojas.occurredOn, "2026-08-29");
  assert.equal(news.filter((row) => /Rickenbacker/.test(row.summary)).length, 1);

  const filed = [
    vegas,
    fortMyers,
    lanier,
    tulsa,
    montgomery,
    bridgeport,
    springfield,
    dublin,
    arlington,
    nunez,
    lamproe,
    seligman,
    fallRiver,
    oday,
  ];
  assert.equal(filed.filter((row) => row.reviewStatus === "published").length, 12);
  assert.equal(filed.filter((row) => row.reviewStatus === "pending").length, 2);
  assert.equal(filed.filter((row) => row.outcome === "killed").length, 6);
  assert.equal(news.filter((row) => row.reviewStatus === "published").length, 348);
  assert.equal(news.filter((row) => row.reviewStatus === "pending").length, 222);
  assert.equal(news.length, 570);
  const ids = new Set(news.map((row) => row.id));
  assert.equal(ids.size, news.length);
  const prepared = prepareImports(root);
  for (const row of filed) {
    assert.ok(
      prepared.news.some((item) => item.id === row.id),
      row.id,
    );
  }
});

test("Dec 13 2026 desk sweep publishes five injuries and records the Milwaukee death", () => {
  const news = JSON.parse(readFileSync(join(root, "data/crash-imports/news.json"), "utf8"));
  const byId = new Map(news.map((row) => [row.id, row]));

  const allegan = byId.get("news-f1598200a84c1872");
  assert.equal(news[0].id, allegan.id);
  assert.equal(allegan.reviewStatus, "published");
  assert.equal(allegan.verified, true);
  assert.equal(allegan.outcome, "serious_injury");
  assert.equal(allegan.severity, "high");
  assert.equal(allegan.fatalities, 0);
  assert.equal(allegan.injured, 1);
  assert.equal(allegan.victimName, null);
  assert.equal(allegan.victimAgeBand, null);
  assert.equal(allegan.driverStatus, "charged");
  assert.equal(allegan.vehicleType, "car");
  assert.equal(allegan.crashType, "other");
  assert.equal(allegan.lighting, "dusk");
  assert.equal(allegan.city, "Manlius Township");
  assert.equal(allegan.stateCode, "MI");
  assert.equal(allegan.region, "Midwest");
  assert.equal(allegan.occurredOn, "2026-12-12");
  assert.equal(allegan.latitude, 42.59436);
  assert.equal(allegan.longitude, -86.08546);
  assert.match(allegan.summary, /5:30 p\.m\./);
  assert.match(allegan.summary, /124th Avenue/);
  assert.match(allegan.summary, /not released/);
  assert.match(allegan.context, /WHTC/);
  assert.match(allegan.context, /Census Bureau/);
  assert.equal(allegan.sourceName, "WWMT");

  const cedar = byId.get("news-851b8a2f21f628e3");
  assert.equal(news[1].id, cedar.id);
  assert.equal(cedar.reviewStatus, "published");
  assert.equal(cedar.verified, true);
  assert.equal(cedar.outcome, "serious_injury");
  assert.equal(cedar.severity, "high");
  assert.equal(cedar.fatalities, 0);
  assert.equal(cedar.injured, 1);
  assert.equal(cedar.victimName, null);
  assert.equal(cedar.victimAgeBand, "20\u201329");
  assert.equal(cedar.driverStatus, "unknown");
  assert.equal(cedar.vehicleType, "pickup");
  assert.equal(cedar.crashType, "intersection");
  assert.equal(cedar.lighting, "dusk");
  assert.equal(cedar.city, "Cedar Rapids");
  assert.equal(cedar.stateCode, "IA");
  assert.equal(cedar.occurredOn, "2026-12-12");
  assert.equal(cedar.latitude, 41.98211);
  assert.equal(cedar.longitude, -91.65806);
  assert.match(cedar.summary, /5 p\.m\./);
  assert.match(cedar.summary, /25-year-old/);
  assert.match(cedar.context, /Iowa Media Group/);
  assert.equal(cedar.sourceName, "KCRG");

  const davie = byId.get("news-f018d0f3f57dc8cf");
  assert.equal(news[2].id, davie.id);
  assert.equal(davie.reviewStatus, "published");
  assert.equal(davie.verified, true);
  assert.equal(davie.outcome, "killed");
  assert.equal(davie.severity, "critical");
  assert.equal(davie.fatalities, 1);
  assert.equal(davie.injured, 3);
  assert.equal(davie.victimName, "Jonathan Segui Oramas");
  assert.equal(davie.victimAgeBand, "40\u201349");
  assert.equal(davie.driverStatus, "at_scene");
  assert.equal(davie.vehicleType, "SUV");
  assert.equal(davie.lighting, "daylight");
  assert.equal(davie.city, "Davie");
  assert.equal(davie.stateCode, "FL");
  assert.equal(davie.occurredOn, "2026-12-12");
  assert.equal(davie.latitude, 26.08011);
  assert.equal(davie.longitude, -80.32219);
  assert.match(davie.summary, /8:10 a\.m\./);
  assert.match(davie.summary, /3300 block/);
  assert.match(davie.summary, /intensive care/);
  assert.match(davie.context, /Jonathan Segui/);
  assert.match(davie.context, /not expected to face charges/);
  assert.equal(davie.sourceName, "South Florida Sun Sentinel");

  const mason = byId.get("news-fa17ee0dcb50f3fe");
  assert.equal(news[3].id, mason.id);
  assert.equal(mason.reviewStatus, "published");
  assert.equal(mason.verified, true);
  assert.equal(mason.outcome, "serious_injury");
  assert.equal(mason.severity, "high");
  assert.equal(mason.fatalities, 0);
  assert.equal(mason.injured, 1);
  assert.equal(mason.victimName, "Justin Smith");
  assert.equal(mason.victimAgeBand, "50\u201359");
  assert.equal(mason.driverStatus, "at_scene");
  assert.equal(mason.vehicleType, "Chevrolet Blazer");
  assert.equal(mason.crashType, "intersection");
  assert.equal(mason.lighting, "dark");
  assert.equal(mason.policeReportId, "202600268748");
  assert.equal(mason.city, "Mason City");
  assert.equal(mason.stateCode, "IA");
  assert.equal(mason.occurredOn, "2026-12-12");
  assert.equal(mason.latitude, 43.14722);
  assert.equal(mason.longitude, -93.20592);
  assert.match(mason.summary, /1:15 a\.m\./);
  assert.match(mason.summary, /Joshua Dahmes/);
  assert.match(mason.context, /pedestrian/);
  assert.equal(mason.sourceName, "KIMT");
  assert.equal(news.filter((row) => row.victimName === "Justin Smith").length, 1);

  const watab = byId.get("news-aacb7a0d63e99e85");
  assert.equal(news[4].id, watab.id);
  assert.equal(watab.reviewStatus, "published");
  assert.equal(watab.verified, true);
  assert.equal(watab.outcome, "serious_injury");
  assert.equal(watab.severity, "moderate");
  assert.equal(watab.fatalities, 0);
  assert.equal(watab.injured, 1);
  assert.equal(watab.victimName, "Wayne Haagenson");
  assert.equal(watab.victimAgeBand, "20\u201329");
  assert.equal(watab.driverStatus, "at_scene");
  assert.equal(watab.vehicleType, "car");
  assert.equal(watab.crashType, "intersection");
  assert.equal(watab.lighting, "daylight");
  assert.equal(watab.city, "Watab Township");
  assert.equal(watab.stateCode, "MN");
  assert.equal(watab.occurredOn, "2026-12-11");
  assert.equal(watab.latitude, 45.6639);
  assert.equal(watab.longitude, -94.17654);
  assert.match(watab.summary, /e-bike/);
  assert.match(watab.summary, /66th Street Northwest/);
  assert.match(watab.context, /St\. Cloud Hospital/);
  assert.equal(watab.sourceName, "WJON");
  assert.equal(news.filter((row) => row.victimName === "Wayne Haagenson").length, 1);

  const avery = byId.get("news-f467aadc81309e42");
  assert.equal(avery.outcome, "killed");
  assert.equal(avery.victimName, "Gregory Avery");
  assert.equal(avery.occurredOn, "2026-12-07");
  assert.equal(avery.city, "Milwaukee");
  assert.match(avery.summary, /Neng Vang/);
  assert.equal(news.filter((row) => row.victimName === "Gregory Avery").length, 1);
  assert.equal(news.filter((row) => row.city === "Milwaukee" && row.occurredOn === "2026-12-07").length, 1);

  assert.equal(news.filter((row) => row.city === "Las Vegas" && row.occurredOn === "2026-12-11").length, 1);
  assert.equal(news.filter((row) => row.city === "Fort Myers" && row.occurredOn === "2026-12-11").length, 1);
  assert.equal(news.filter((row) => row.victimName === "Benjamin Lanier").length, 1);
  assert.equal(news.filter((row) => row.victimName === "Johney Lamproe").length, 1);
  assert.equal(news.filter((row) => row.victimName === "Robert Calvo Nunez").length, 1);
  assert.equal(news.filter((row) => row.victimName === "Josh Boxer").length, 1);
  assert.equal(news.filter((row) => row.victimName === "Taryn Thomas").length, 1);
  assert.equal(news.filter((row) => /Churn Creek Road/.test(row.summary)).length, 1);
  assert.equal(news.filter((row) => /Beech Island|Sweetbrier|Oppenheimer/.test(JSON.stringify(row))).length, 0);

  const filed = [allegan, cedar, davie, mason, watab];
  assert.equal(filed.filter((row) => row.reviewStatus === "published").length, 5);
  assert.equal(filed.filter((row) => row.outcome === "killed").length, 1);
  assert.equal(news.filter((row) => row.victimName === "Jonathan Segui Oramas").length, 1);
  assert.ok(filed.every((row) => row.ingestSource === "news" && row.verified === true));
  assert.ok(filed.every((row) => row.datePrecision === "day" && row.locationPrecision === "town"));
  assert.equal(news.filter((row) => row.reviewStatus === "published").length, 348);
  assert.equal(news.filter((row) => row.reviewStatus === "pending").length, 222);
  assert.equal(news.length, 570);
  const ids = new Set(news.map((row) => row.id));
  assert.equal(ids.size, news.length);
  const prepared = prepareImports(root);
  for (const row of filed) {
    assert.ok(
      prepared.news.some((item) => item.id === row.id),
      row.id,
    );
  }
});

test("Dec 14 2026 desk sweep publishes the Toledo e-bike hit-and-run and queues Greenville and Panama City", () => {
  const news = JSON.parse(readFileSync(join(root, "data/crash-imports/news.json"), "utf8"));
  const byId = new Map(news.map((row) => [row.id, row]));

  const toledo = byId.get("news-c4ba7a35d89fadd7");
  assert.equal(toledo.reviewStatus, "published");
  assert.equal(toledo.verified, true);
  assert.equal(toledo.outcome, "serious_injury");
  assert.equal(toledo.severity, "high");
  assert.equal(toledo.fatalities, 0);
  assert.equal(toledo.injured, 1);
  assert.equal(toledo.victimName, "Anthony Mora");
  assert.equal(toledo.victimAgeBand, "10\u201319");
  assert.equal(toledo.driverStatus, "fled");
  assert.equal(toledo.vehicleType, "SUV");
  assert.equal(toledo.crashType, "hit-and-run");
  assert.equal(toledo.roadwayType, "Woodsdale Avenue");
  assert.equal(toledo.lighting, "dark");
  assert.equal(toledo.helmet, "unknown");
  assert.equal(toledo.city, "Toledo");
  assert.equal(toledo.stateCode, "OH");
  assert.equal(toledo.region, "Midwest");
  assert.equal(toledo.occurredOn, "2026-12-12");
  assert.equal(toledo.datePrecision, "day");
  assert.equal(toledo.locationPrecision, "town");
  assert.equal(toledo.latitude, 41.62903);
  assert.equal(toledo.longitude, -83.5869);
  assert.match(toledo.summary, /9:12 p\.m\./);
  assert.match(toledo.summary, /from behind/);
  assert.match(toledo.summary, /Mercy Health St\. Vincent/);
  assert.match(toledo.context, /WTOL/);
  assert.match(toledo.context, /419-255-1111/);
  assert.match(toledo.context, /Census Bureau/);
  assert.equal(toledo.sourceName, "The Toledo Blade");
  assert.equal(
    toledo.sourceUrl,
    "https://www.toledoblade.com/local/police-fire/2026/12/13/teenager-seriously-injured-south-toledo-e-bike-accident/stories/20261213107",
  );
  assert.equal(news.filter((row) => row.victimName === "Anthony Mora").length, 1);

  const greenville = byId.get("news-0e492429b7b831dd");
  assert.equal(greenville.reviewStatus, "pending");
  assert.equal(greenville.verified, false);
  assert.equal(greenville.outcome, "serious_injury");
  assert.equal(greenville.severity, "high");
  assert.equal(greenville.fatalities, 0);
  assert.equal(greenville.injured, 1);
  assert.equal(greenville.victimName, null);
  assert.equal(greenville.vehicleType, null);
  assert.equal(greenville.driverStatus, "at_scene");
  assert.equal(greenville.lighting, "daylight");
  assert.equal(greenville.city, "Greenville");
  assert.equal(greenville.stateCode, "SC");
  assert.equal(greenville.region, "South");
  assert.equal(greenville.occurredOn, "2026-12-12");
  assert.equal(greenville.datePrecision, "day");
  assert.equal(greenville.locationPrecision, "town");
  assert.equal(greenville.latitude, 34.8713);
  assert.equal(greenville.longitude, -82.35853);
  assert.match(greenville.summary, /12:35 p\.m\./);
  assert.match(greenville.summary, /Jack in the Box/);
  assert.match(greenville.context, /^Pending because the vehicle type is not stated/);
  assert.match(greenville.context, /Census Bureau/);
  assert.equal(greenville.sourceName, "FOX Carolina");
  assert.equal(news.filter((row) => row.city === "Greenville" && row.stateCode === "NC").length, 1);

  const panama = byId.get("news-28f1571b6bb239b6");
  assert.equal(panama.reviewStatus, "pending");
  assert.equal(panama.verified, false);
  assert.equal(panama.outcome, "serious_injury");
  assert.equal(panama.severity, "high");
  assert.equal(panama.fatalities, 0);
  assert.equal(panama.injured, 1);
  assert.equal(panama.victimName, null);
  assert.equal(panama.vehicleType, "car");
  assert.equal(panama.crashType, "intersection");
  assert.equal(panama.driverStatus, "unknown");
  assert.equal(panama.lighting, null);
  assert.equal(panama.city, "Panama City");
  assert.equal(panama.stateCode, "FL");
  assert.equal(panama.region, "South");
  assert.equal(panama.occurredOn, "2026-12-14");
  assert.equal(panama.datePrecision, "published");
  assert.equal(panama.locationPrecision, "town");
  assert.equal(panama.latitude, 30.1754);
  assert.equal(panama.longitude, -85.69736);
  assert.match(panama.summary, /Hickory/);
  assert.match(panama.context, /^Pending because the only account is an unofficial AI-generated/);
  assert.match(panama.context, /Census Bureau/);
  assert.match(panama.context, /injured 1/);
  assert.equal(panama.sourceName, "CrimeRadar");
  assert.equal(news.filter((row) => row.city === "Panama City Beach").length, 2);

  const filed = [toledo, greenville, panama];

  assert.equal(filed.filter((row) => row.reviewStatus === "published").length, 1);
  assert.equal(filed.filter((row) => row.reviewStatus === "pending").length, 2);
  assert.ok(filed.every((row) => row.ingestSource === "news" && row.helmet === "unknown"));
  assert.equal(news.filter((row) => row.reviewStatus === "published").length, 348);
  assert.equal(news.filter((row) => row.reviewStatus === "pending").length, 222);
  assert.equal(news.length, 570);
  const ids = new Set(news.map((row) => row.id));
  assert.equal(ids.size, news.length);
  const prepared = prepareImports(root);
  for (const row of filed) {
    assert.ok(
      prepared.news.some((item) => item.id === row.id),
      row.id,
    );
  }
});
test("Dec 15 2026 desk sweep publishes four crashes and queues five incomplete reports", () => {
  const news = JSON.parse(readFileSync(join(root, "data/crash-imports/news.json"), "utf8"));
  const byId = new Map(news.map((row) => [row.id, row]));

  const clinton = byId.get("news-0bbe87bb2185945f");
  assert.equal(news.at(-256).id, clinton.id);
  assert.equal(clinton.reviewStatus, "published");
  assert.equal(clinton.verified, true);
  assert.equal(clinton.outcome, "serious_injury");
  assert.equal(clinton.severity, "critical");
  assert.equal(clinton.fatalities, 0);
  assert.equal(clinton.injured, 1);
  assert.equal(clinton.victimName, null);
  assert.equal(clinton.driverStatus, "at_scene");
  assert.equal(clinton.vehicleType, "Nissan Leaf");
  assert.equal(clinton.crashType, "intersection");
  assert.equal(clinton.roadwayType, "Elmore Avenue");
  assert.equal(clinton.lighting, "dark");
  assert.equal(clinton.city, "Clinton Township");
  assert.equal(clinton.stateCode, "OH");
  assert.equal(clinton.region, "Midwest");
  assert.equal(clinton.occurredOn, "2026-12-14");
  assert.equal(clinton.datePrecision, "day");
  assert.equal(clinton.locationPrecision, "town");
  assert.equal(clinton.latitude, 40.04214);
  assert.equal(clinton.longitude, -82.96986);
  assert.match(clinton.summary, /7:05 p\.m\./);
  assert.match(clinton.summary, /cabinet/);
  assert.match(clinton.summary, /not released/);
  assert.match(clinton.context, /Census Bureau/);
  assert.match(clinton.context, /614-525-6113/);
  assert.equal(clinton.sourceName, "WSYX");

  const wolf = byId.get("news-356d1d6f2eb31808");
  assert.equal(news.at(-255).id, wolf.id);
  assert.equal(wolf.reviewStatus, "published");
  assert.equal(wolf.verified, true);
  assert.equal(wolf.outcome, "serious_injury");
  assert.equal(wolf.severity, "high");
  assert.equal(wolf.fatalities, 0);
  assert.equal(wolf.injured, 1);
  assert.equal(wolf.victimName, "Brian Wolf");
  assert.equal(wolf.victimAgeBand, "50\u201359");
  assert.equal(wolf.driverStatus, "unknown");
  assert.equal(wolf.vehicleType, "2025 Toyota");
  assert.equal(wolf.crashType, "intersection");
  assert.equal(wolf.lighting, "daylight");
  assert.equal(wolf.city, "North Babylon");
  assert.equal(wolf.stateCode, "NY");
  assert.equal(wolf.region, "Northeast");
  assert.equal(wolf.occurredOn, "2026-12-14");
  assert.equal(wolf.latitude, 40.73021);
  assert.equal(wolf.longitude, -73.32083);
  assert.match(wolf.summary, /10 a\.m\./);
  assert.match(wolf.summary, /Patricia Zotto/);
  assert.match(wolf.summary, /e-bike/);
  assert.match(wolf.context, /December 12/);
  assert.match(wolf.context, /OpenStreetMap/);
  assert.equal(wolf.sourceName, "Greater Long Island");
  assert.equal(news.filter((row) => row.victimName === "Brian Wolf").length, 1);

  const auburn = byId.get("news-48ef34704ecbbe79");
  assert.equal(news.at(-254).id, auburn.id);
  assert.equal(auburn.reviewStatus, "published");
  assert.equal(auburn.verified, true);
  assert.equal(auburn.outcome, "serious_injury");
  assert.equal(auburn.severity, "high");
  assert.equal(auburn.fatalities, 0);
  assert.equal(auburn.injured, 1);
  assert.equal(auburn.victimName, null);
  assert.equal(auburn.vehicleType, "Toyota");
  assert.equal(auburn.crashType, "intersection");
  assert.equal(auburn.lighting, "daylight");
  assert.equal(auburn.city, "Auburn");
  assert.equal(auburn.stateCode, "CA");
  assert.equal(auburn.region, "West");
  assert.equal(auburn.occurredOn, "2026-12-11");
  assert.equal(auburn.latitude, 38.94198);
  assert.equal(auburn.longitude, -121.0988);
  assert.match(auburn.summary, /7:30 a\.m\./);
  assert.match(auburn.summary, /head/);
  assert.match(auburn.context, /ambulance/);
  assert.match(auburn.context, /Census Bureau/);
  assert.equal(auburn.sourceName, "AutoAccident.com");

  const lubbock = byId.get("news-bcdd6f8395a3de45");
  assert.equal(news.at(-253).id, lubbock.id);
  assert.equal(lubbock.reviewStatus, "published");
  assert.equal(lubbock.verified, true);
  assert.equal(lubbock.outcome, "killed");
  assert.equal(lubbock.severity, "critical");
  assert.equal(lubbock.fatalities, 1);
  assert.equal(lubbock.injured, 0);
  assert.equal(lubbock.victimName, "Hong Huang");
  assert.equal(lubbock.victimAgeBand, "70\u201379");
  assert.equal(lubbock.vehicleType, "pickup");
  assert.equal(lubbock.crashType, "other");
  assert.equal(lubbock.lighting, "dark");
  assert.equal(lubbock.city, "Lubbock");
  assert.equal(lubbock.stateCode, "TX");
  assert.equal(lubbock.region, "South");
  assert.equal(lubbock.occurredOn, "2026-12-14");
  assert.equal(lubbock.latitude, 33.54876);
  assert.equal(lubbock.longitude, -101.89281);
  assert.match(lubbock.summary, /Hong Huang/);
  assert.match(lubbock.summary, /9:44 p\.m\./);
  assert.doesNotMatch(lubbock.summary, /not released/);
  assert.match(lubbock.context, /Knoxville/);
  assert.match(lubbock.context, /3600 block/);
  assert.match(lubbock.context, /Census Bureau/);
  assert.equal(lubbock.sourceName, "KCBD");

  const pike = byId.get("news-e3ba7535718bae11");
  assert.equal(news.at(-252).id, pike.id);
  assert.equal(pike.reviewStatus, "pending");
  assert.equal(pike.verified, false);
  assert.equal(pike.outcome, "serious_injury");
  assert.equal(pike.severity, "high");
  assert.equal(pike.fatalities, 0);
  assert.equal(pike.injured, 1);
  assert.equal(pike.victimName, null);
  assert.equal(pike.driverStatus, "charged");
  assert.equal(pike.vehicleType, "Chevrolet Trailblazer");
  assert.equal(pike.crashType, "hit-and-run");
  assert.equal(pike.lighting, "daylight");
  assert.equal(pike.city, "Pike County");
  assert.equal(pike.stateCode, "KY");
  assert.equal(pike.region, "South");
  assert.equal(pike.occurredOn, "2026-12-11");
  assert.equal(pike.datePrecision, "day");
  assert.equal(pike.latitude, null);
  assert.equal(pike.longitude, null);
  assert.match(pike.summary, /Eric J\. Varney/);
  assert.match(pike.summary, /Cowpen Road/);
  assert.match(pike.context, /^Pending because no report states that the bicyclist was injured/);
  assert.equal(pike.sourceName, "WYMT");

  const cruces = byId.get("news-b0f1ad914eb8ae87");
  assert.equal(news.at(-251).id, cruces.id);
  assert.equal(cruces.reviewStatus, "pending");
  assert.equal(cruces.verified, false);
  assert.equal(cruces.outcome, "serious_injury");
  assert.equal(cruces.severity, "moderate");
  assert.equal(cruces.vehicleType, "Dodge Ram 3500");
  assert.equal(cruces.crashType, "intersection");
  assert.equal(cruces.city, "Las Cruces");
  assert.equal(cruces.stateCode, "NM");
  assert.equal(cruces.occurredOn, "2026-12-15");
  assert.equal(cruces.datePrecision, "published");
  assert.equal(cruces.latitude, 32.30573);
  assert.equal(cruces.longitude, -106.78031);
  assert.match(cruces.summary, /ankle/);
  assert.match(cruces.context, /^Pending because the only account is an unofficial AI-generated/);
  assert.equal(cruces.sourceName, "CrimeRadar");

  const elizabeth = byId.get("news-efd0715abdcdd3cc");
  assert.equal(news.at(-250).id, elizabeth.id);
  assert.equal(elizabeth.reviewStatus, "pending");
  assert.equal(elizabeth.verified, false);
  assert.equal(elizabeth.outcome, "serious_injury");
  assert.equal(elizabeth.city, "Elizabeth");
  assert.equal(elizabeth.stateCode, "NJ");
  assert.equal(elizabeth.occurredOn, "2026-12-13");
  assert.equal(elizabeth.vehicleType, "car");
  assert.equal(elizabeth.crashType, "intersection");
  assert.match(elizabeth.summary, /No injury is stated/);
  assert.match(elizabeth.context, /^Pending because no report states an injury/);
  assert.equal(elizabeth.sourceName, "CrimeRadar");

  const santa = byId.get("news-5c416b7afaff1c4f");
  assert.equal(news.at(-249).id, santa.id);
  assert.equal(santa.reviewStatus, "pending");
  assert.equal(santa.verified, false);
  assert.equal(santa.outcome, "serious_injury");
  assert.equal(santa.severity, "critical");
  assert.equal(santa.fatalities, 0);
  assert.equal(santa.injured, 1);
  assert.equal(santa.victimName, null);
  assert.equal(santa.victimAgeBand, "30\u201339");
  assert.equal(santa.vehicleType, null);
  assert.equal(santa.city, "Santa Barbara");
  assert.equal(santa.stateCode, "CA");
  assert.equal(santa.occurredOn, "2026-12-13");
  assert.equal(santa.latitude, 34.41642);
  assert.equal(santa.longitude, -119.68047);
  assert.match(santa.summary, /Amtrak/);
  assert.match(santa.context, /^Pending because no motor vehicle was involved/);
  assert.equal(santa.sourceName, "Noozhawk");
  assert.equal(news.filter((row) => row.city === "Santa Barbara" && row.occurredOn === "2026-12-06").length, 1);

  const keystone = byId.get("news-0d71c39dd3844324");
  assert.equal(news.at(-248).id, keystone.id);
  assert.equal(keystone.reviewStatus, "pending");
  assert.equal(keystone.verified, false);
  assert.equal(keystone.outcome, "serious_injury");
  assert.equal(keystone.vehicleType, null);
  assert.equal(keystone.city, "Springfield Township");
  assert.equal(keystone.stateCode, "PA");
  assert.equal(keystone.occurredOn, "2026-12-14");
  assert.equal(keystone.datePrecision, "published");
  assert.equal(keystone.latitude, null);
  assert.equal(keystone.roadwayType, "Keystone Road");
  assert.match(keystone.context, /^Pending because the crash date is not stated/);
  assert.equal(keystone.sourceName, "NewsBreak");

  const lawton = byId.get("news-9c701d86cb1caf09");
  assert.match(lawton.summary, /Michael Ray McKinney/);
  assert.match(lawton.summary, /6:15 a\.m\./);
  assert.equal(news.filter((row) => row.city === "Lawton" && row.occurredOn === "2026-12-08").length, 1);

  const vegas = byId.get("news-e71b82fc1ca72b0b");
  assert.match(vegas.context, /Dodge Ram/);
  assert.equal(vegas.injured, 0);
  assert.equal(news.filter((row) => row.city === "Las Vegas" && row.occurredOn === "2026-12-11").length, 1);
  assert.equal(news.filter((row) => row.city === "Cedar Rapids" && row.occurredOn === "2026-12-12").length, 1);
  assert.equal(news.filter((row) => row.victimName === "Justin Smith").length, 1);
  assert.equal(news.filter((row) => row.city === "Panama City" && row.occurredOn === "2026-12-14").length, 1);

  const filed = [clinton, wolf, auburn, lubbock, pike, cruces, elizabeth, santa, keystone];
  assert.equal(filed.filter((row) => row.reviewStatus === "published").length, 4);
  assert.equal(filed.filter((row) => row.reviewStatus === "pending").length, 5);
  assert.equal(filed.filter((row) => row.outcome === "killed").length, 1);
  assert.ok(filed.every((row) => row.ingestSource === "news" && row.helmet === "unknown"));
  assert.equal(news.filter((row) => row.reviewStatus === "published").length, 348);
  assert.equal(news.filter((row) => row.reviewStatus === "pending").length, 222);
  assert.equal(news.length, 570);
  const ids = new Set(news.map((row) => row.id));
  assert.equal(ids.size, news.length);
  const prepared15 = prepareImports(root);
  for (const row of filed) {
    assert.ok(
      prepared15.news.some((item) => item.id === row.id),
      row.id,
    );
  }
});

test("Dec 16 2026 desk sweep publishes three crashes and names the Lubbock rider", () => {
  const news = JSON.parse(readFileSync(join(root, "data/crash-imports/news.json"), "utf8"));
  const byId = new Map(news.map((row) => [row.id, row]));

  const riverside = byId.get("news-962aaab6c73545ca");
  assert.equal(news.at(-247).id, riverside.id);
  assert.equal(riverside.reviewStatus, "published");
  assert.equal(riverside.verified, true);
  assert.equal(riverside.outcome, "killed");
  assert.equal(riverside.severity, "critical");
  assert.equal(riverside.fatalities, 1);
  assert.equal(riverside.injured, 0);
  assert.equal(riverside.victimName, null);
  assert.equal(riverside.driverStatus, "unknown");
  assert.equal(riverside.vehicleType, "flatbed truck");
  assert.equal(riverside.crashType, "other");
  assert.equal(riverside.roadwayType, "Iowa Avenue");
  assert.equal(riverside.lighting, "daylight");
  assert.equal(riverside.city, "Riverside");
  assert.equal(riverside.stateCode, "CA");
  assert.equal(riverside.region, "West");
  assert.equal(riverside.occurredOn, "2026-12-15");
  assert.equal(riverside.datePrecision, "day");
  assert.equal(riverside.locationPrecision, "town");
  assert.equal(riverside.latitude, 33.99288);
  assert.equal(riverside.longitude, -117.33974);
  assert.match(riverside.summary, /noon/);
  assert.match(riverside.summary, /No\. 2 lane/);
  assert.match(riverside.summary, /not released/);
  assert.match(riverside.context, /Benjamin Lanier/);
  assert.match(riverside.context, /Census Bureau/);
  assert.match(riverside.context, /2100 IOWA AVE/);
  assert.equal(riverside.sourceName, "BikinginLA");
  assert.equal(
    riverside.sourceUrl,
    "https://bikinginla.com/2026/12/16/ebike-rider-killed-by-truck-driver-in-riverside-tuesday-third-rivco-ebike-rider-killed-in-less-than-ten-days/",
  );
  assert.equal(
    news.filter((row) => row.city === "Riverside" && row.occurredOn === "2026-12-15").length,
    1,
  );

  const montgomery = byId.get("news-7e5c017c0f481c91");
  assert.equal(news.at(-246).id, montgomery.id);
  assert.equal(montgomery.reviewStatus, "published");
  assert.equal(montgomery.verified, true);
  assert.equal(montgomery.outcome, "serious_injury");
  assert.equal(montgomery.severity, "moderate");
  assert.equal(montgomery.fatalities, 0);
  assert.equal(montgomery.injured, 1);
  assert.equal(montgomery.victimName, null);
  assert.equal(montgomery.victimAgeBand, "30\u201339");
  assert.equal(montgomery.vehicleType, null);
  assert.equal(montgomery.crashType, "intersection");
  assert.equal(montgomery.roadwayType, "Knapp Road");
  assert.equal(montgomery.lighting, "daylight");
  assert.equal(montgomery.city, "Montgomeryville");
  assert.equal(montgomery.stateCode, "PA");
  assert.equal(montgomery.region, "Northeast");
  assert.equal(montgomery.occurredOn, "2026-12-15");
  assert.equal(montgomery.datePrecision, "day");
  assert.equal(montgomery.locationPrecision, "town");
  assert.equal(montgomery.latitude, 40.22886);
  assert.equal(montgomery.longitude, -75.23684);
  assert.match(montgomery.summary, /3:44 p\.m\./);
  assert.match(montgomery.summary, /class three/);
  assert.match(montgomery.summary, /Jefferson Lansdale/);
  assert.match(montgomery.context, /pedestrian struck/);
  assert.match(montgomery.context, /NORTH WALES/);
  assert.match(montgomery.context, /Census Bureau/);
  assert.equal(montgomery.sourceName, "North Penn Now");
  assert.equal(news.filter((row) => row.city === "Montgomeryville").length, 1);

  const garden = byId.get("news-d035665d29d2b807");
  assert.equal(news.at(-245).id, garden.id);
  assert.equal(garden.reviewStatus, "published");
  assert.equal(garden.verified, true);
  assert.equal(garden.outcome, "serious_injury");
  assert.equal(garden.severity, "high");
  assert.equal(garden.fatalities, 0);
  assert.equal(garden.injured, 1);
  assert.equal(garden.victimName, null);
  assert.equal(garden.driverStatus, "fled");
  assert.equal(garden.vehicleType, "pickup");
  assert.equal(garden.crashType, "hit-and-run");
  assert.equal(garden.roadwayType, "Burnsed Boulevard");
  assert.equal(garden.lighting, "dark");
  assert.equal(garden.city, "Garden City");
  assert.equal(garden.stateCode, "GA");
  assert.equal(garden.region, "South");
  assert.equal(garden.occurredOn, "2026-12-10");
  assert.equal(garden.datePrecision, "day");
  assert.equal(garden.locationPrecision, "town");
  assert.equal(garden.latitude, 32.09852);
  assert.equal(garden.longitude, -81.14347);
  assert.match(garden.summary, /6:48 a\.m\./);
  assert.match(garden.summary, /fled/);
  assert.match(garden.context, /Dodge Ram/);
  assert.match(garden.context, /Thomson/);
  assert.match(garden.context, /OpenStreetMap/);
  assert.match(garden.context, /912-234-2020/);
  assert.equal(garden.sourceName, "WSAV");
  assert.equal(news.filter((row) => row.city === "Garden City").length, 1);

  const lubbock = byId.get("news-bcdd6f8395a3de45");
  assert.equal(lubbock.reviewStatus, "published");
  assert.equal(lubbock.victimName, "Hong Huang");
  assert.equal(lubbock.victimAgeBand, "70\u201379");
  assert.equal(lubbock.city, "Lubbock");
  assert.equal(lubbock.roadwayType, "50th Street");
  assert.equal(lubbock.latitude, 33.54876);
  assert.equal(lubbock.longitude, -101.89281);
  assert.match(lubbock.summary, /Kenosha Avenue/);
  assert.doesNotMatch(lubbock.summary, /not released/);
  assert.match(lubbock.context, /Knoxville/);
  assert.match(lubbock.context, /keeps Kenosha Avenue/);
  assert.equal(
    lubbock.sourceUrl,
    "https://www.kcbd.com/2026/12/15/bicyclist-killed-central-lubbock-crash-monday-night/",
  );
  assert.equal(news.filter((row) => row.victimName === "Hong Huang").length, 1);
  assert.equal(news.filter((row) => row.city === "Lubbock" && row.occurredOn === "2026-12-14").length, 1);

  const pike = byId.get("news-e3ba7535718bae11");
  assert.equal(pike.reviewStatus, "pending");
  assert.match(pike.context, /^Pending because no report states that the bicyclist was injured/);

  assert.equal(
    news.filter((row) => /Lancaster encampment/i.test(`${row.title} ${row.summary} ${row.context}`)).length,
    0,
  );
  assert.equal(news.filter((row) => row.city === "North Aurora").length, 0);
  assert.equal(news.filter((row) => /Lori Ann Carreon/.test(row.victimName || "")).length, 0);

  const filed = [riverside, montgomery, garden];
  assert.equal(filed.filter((row) => row.reviewStatus === "published").length, 3);
  assert.equal(filed.filter((row) => row.outcome === "killed").length, 1);
  assert.ok(filed.every((row) => row.verified === true && row.ingestSource === "news"));
  assert.ok(filed.every((row) => row.datePrecision === "day" && row.locationPrecision === "town"));
  assert.ok(filed.every((row) => row.helmet === "unknown"));
  assert.equal(news.filter((row) => row.reviewStatus === "published").length, 348);
  assert.equal(news.filter((row) => row.reviewStatus === "pending").length, 222);
  assert.equal(news.length, 570);
  const ids = new Set(news.map((row) => row.id));
  assert.equal(ids.size, news.length);
  const prepared = prepareImports(root);
  for (const row of filed) {
    assert.ok(
      prepared.news.some((item) => item.id === row.id),
      row.id,
    );
  }
});

test("Dec 17 2026 desk sweep publishes eight crashes", () => {
  const news = JSON.parse(readFileSync(join(root, "data/crash-imports/news.json"), "utf8"));
  const byId = new Map(news.map((row) => [row.id, row]));

  const jacksonville = byId.get("news-1193f74640eb6399");
  assert.equal(news.at(-244).id, jacksonville.id);
  assert.equal(jacksonville.reviewStatus, "published");
  assert.equal(jacksonville.verified, true);
  assert.equal(jacksonville.outcome, "killed");
  assert.equal(jacksonville.severity, "critical");
  assert.equal(jacksonville.fatalities, 1);
  assert.equal(jacksonville.injured, 0);
  assert.equal(jacksonville.victimName, null);
  assert.equal(jacksonville.victimAgeBand, "50\u201359");
  assert.equal(jacksonville.driverStatus, "at_scene");
  assert.equal(jacksonville.vehicleType, "Dodge pickup");
  assert.equal(jacksonville.crashType, "left-cross");
  assert.equal(jacksonville.roadwayType, "Cagle Road");
  assert.equal(jacksonville.lighting, "daylight");
  assert.equal(jacksonville.city, "Jacksonville");
  assert.equal(jacksonville.stateCode, "FL");
  assert.equal(jacksonville.region, "South");
  assert.equal(jacksonville.occurredOn, "2026-12-16");
  assert.equal(jacksonville.datePrecision, "day");
  assert.equal(jacksonville.locationPrecision, "town");
  assert.equal(jacksonville.latitude, 30.26858);
  assert.equal(jacksonville.longitude, -81.61371);
  assert.match(jacksonville.summary, /1:50 p\.m\./);
  assert.match(jacksonville.summary, /not released/);
  assert.match(jacksonville.context, /Bowden/);
  assert.match(jacksonville.context, /Census Bureau/);
  assert.match(jacksonville.context, /UNIVERSITY BLVD W & CAGLE RD/);
  assert.equal(jacksonville.sourceName, "Action News Jax");
  assert.equal(
    jacksonville.sourceUrl,
    "https://www.actionnewsjax.com/news/local/jacksonville-police-responding-deadly-crash-off-university-boulevard-west/INP4IBA5ABCBZKIDNFGHTH7C2A/",
  );
  assert.equal(
    news.filter((row) => row.city === "Jacksonville" && row.occurredOn === "2026-12-16").length,
    1,
  );

  const pontiac = byId.get("news-68ff99b70f1671e6");
  assert.equal(news.at(-243).id, pontiac.id);
  assert.equal(pontiac.reviewStatus, "published");
  assert.equal(pontiac.verified, true);
  assert.equal(pontiac.outcome, "killed");
  assert.equal(pontiac.severity, "critical");
  assert.equal(pontiac.fatalities, 1);
  assert.equal(pontiac.injured, 0);
  assert.equal(pontiac.victimName, "Steven L. Cooper");
  assert.equal(pontiac.victimAgeBand, "30\u201339");
  assert.equal(pontiac.driverStatus, "at_scene");
  assert.equal(pontiac.vehicleType, "Jeep Laredo");
  assert.equal(pontiac.crashType, "hit-from-behind");
  assert.equal(pontiac.roadwayType, "Illinois Route 23");
  assert.equal(pontiac.lighting, "dark");
  assert.equal(pontiac.city, "Pontiac");
  assert.equal(pontiac.stateCode, "IL");
  assert.equal(pontiac.region, "Midwest");
  assert.equal(pontiac.occurredOn, "2026-12-15");
  assert.equal(pontiac.datePrecision, "day");
  assert.equal(pontiac.locationPrecision, "town");
  assert.equal(pontiac.latitude, 40.91155);
  assert.equal(pontiac.longitude, -88.6431);
  assert.match(pontiac.summary, /6:43 a\.m\./);
  assert.match(pontiac.summary, /Stephen Hartke/);
  assert.match(pontiac.context, /OpenStreetMap/);
  assert.match(pontiac.context, /North 1500 East Road/);
  assert.match(pontiac.context, /7:12 a\.m\./);
  assert.equal(pontiac.sourceName, "WMBD");
  assert.equal(news.filter((row) => row.victimName === "Steven L. Cooper").length, 1);

  const tampa = byId.get("news-7ebbcc783fe302a8");
  assert.equal(news.at(-242).id, tampa.id);
  assert.equal(tampa.reviewStatus, "published");
  assert.equal(tampa.verified, true);
  assert.equal(tampa.outcome, "serious_injury");
  assert.equal(tampa.severity, "critical");
  assert.equal(tampa.fatalities, 0);
  assert.equal(tampa.injured, 1);
  assert.equal(tampa.victimName, null);
  assert.equal(tampa.driverStatus, "at_scene");
  assert.equal(tampa.vehicleType, "2025 Nissan Ariya");
  assert.equal(tampa.crashType, "other");
  assert.equal(tampa.roadwayType, "North Dale Mabry Highway");
  assert.equal(tampa.lighting, "daylight");
  assert.equal(tampa.city, "Tampa");
  assert.equal(tampa.stateCode, "FL");
  assert.equal(tampa.region, "South");
  assert.equal(tampa.occurredOn, "2026-12-16");
  assert.equal(tampa.latitude, 27.97779);
  assert.equal(tampa.longitude, -82.5055);
  assert.match(tampa.summary, /4 p\.m\./);
  assert.match(tampa.summary, /Steinbrenner/);
  assert.match(tampa.summary, /not released/);
  assert.match(tampa.context, /OpenStreetMap/);
  assert.match(tampa.context, /N DALE MABRY HWY & W TAMPA BAY BLVD/);
  assert.equal(tampa.sourceName, "FOX 13");
  assert.equal(
    news.filter((row) => row.city === "Tampa" && row.occurredOn === "2026-12-16").length,
    1,
  );

  const kalamazoo = byId.get("news-a2c54d5f191e6473");
  assert.equal(news.at(-241).id, kalamazoo.id);
  assert.equal(kalamazoo.reviewStatus, "published");
  assert.equal(kalamazoo.verified, true);
  assert.equal(kalamazoo.outcome, "serious_injury");
  assert.equal(kalamazoo.severity, "critical");
  assert.equal(kalamazoo.fatalities, 0);
  assert.equal(kalamazoo.injured, 1);
  assert.equal(kalamazoo.victimName, null);
  assert.equal(kalamazoo.victimAgeBand, "50\u201359");
  assert.equal(kalamazoo.driverStatus, "fled");
  assert.equal(kalamazoo.vehicleType, null);
  assert.equal(kalamazoo.crashType, "hit-and-run");
  assert.equal(kalamazoo.roadwayType, "South Park Street");
  assert.equal(kalamazoo.lighting, "daylight");
  assert.equal(kalamazoo.city, "Kalamazoo");
  assert.equal(kalamazoo.stateCode, "MI");
  assert.equal(kalamazoo.region, "Midwest");
  assert.equal(kalamazoo.occurredOn, "2026-12-16");
  assert.equal(kalamazoo.latitude, 42.27228);
  assert.equal(kalamazoo.longitude, -85.58555);
  assert.match(kalamazoo.summary, /11 a\.m\./);
  assert.match(kalamazoo.summary, /fled/);
  assert.match(kalamazoo.context, /Maple Court/);
  assert.match(kalamazoo.context, /280 feet/);
  assert.match(kalamazoo.context, /Census Bureau/);
  assert.equal(kalamazoo.sourceName, "WWMT");
  assert.equal(news.filter((row) => row.city === "Kalamazoo").length, 1);

  const goodyear = byId.get("news-85600a8fb82638e3");
  assert.equal(news.at(-240).id, goodyear.id);
  assert.equal(goodyear.reviewStatus, "published");
  assert.equal(goodyear.verified, true);
  assert.equal(goodyear.outcome, "serious_injury");
  assert.equal(goodyear.severity, "moderate");
  assert.equal(goodyear.fatalities, 0);
  assert.equal(goodyear.injured, 1);
  assert.equal(goodyear.victimName, null);
  assert.equal(goodyear.victimAgeBand, "10\u201319");
  assert.equal(goodyear.driverStatus, "at_scene");
  assert.equal(goodyear.vehicleType, "SUV");
  assert.equal(goodyear.crashType, "intersection");
  assert.equal(goodyear.roadwayType, "Wildflower Drive");
  assert.equal(goodyear.lighting, "daylight");
  assert.equal(goodyear.city, "Goodyear");
  assert.equal(goodyear.stateCode, "AZ");
  assert.equal(goodyear.region, "West");
  assert.equal(goodyear.occurredOn, "2026-12-16");
  assert.equal(goodyear.latitude, 33.43928);
  assert.equal(goodyear.longitude, -112.40772);
  assert.match(goodyear.summary, /not life-threatening/);
  assert.match(goodyear.summary, /Sarival/);
  assert.match(goodyear.context, /Wilflower/);
  assert.match(goodyear.context, /OpenStreetMap/);
  assert.equal(goodyear.sourceName, "AZFamily");
  assert.equal(news.filter((row) => row.city === "Goodyear").length, 1);

  const delray = byId.get("news-8690a0324410d42b");
  assert.equal(news.at(-239).id, delray.id);
  assert.equal(delray.reviewStatus, "published");
  assert.equal(delray.verified, true);
  assert.equal(delray.outcome, "serious_injury");
  assert.equal(delray.severity, "critical");
  assert.equal(delray.fatalities, 0);
  assert.equal(delray.injured, 1);
  assert.equal(delray.victimName, null);
  assert.equal(delray.victimAgeBand, "10\u201319");
  assert.equal(delray.driverStatus, "fled");
  assert.equal(delray.vehicleType, "Ford Escape");
  assert.equal(delray.crashType, "hit-and-run");
  assert.equal(delray.roadwayType, "West Linton Boulevard");
  assert.equal(delray.lighting, "dark");
  assert.equal(delray.city, "Delray Beach");
  assert.equal(delray.stateCode, "FL");
  assert.equal(delray.region, "South");
  assert.equal(delray.occurredOn, "2026-12-15");
  assert.equal(delray.latitude, 26.43931);
  assert.equal(delray.longitude, -80.11448);
  assert.match(delray.summary, /6:46 p\.m\./);
  assert.match(delray.summary, /13-year-old/);
  assert.match(delray.summary, /fled/);
  assert.match(delray.context, /561-243-7789/);
  assert.match(delray.context, /Census Bureau/);
  assert.match(delray.context, /5:30 p\.m\./);
  assert.equal(delray.sourceName, "WPEC");
  assert.equal(news.filter((row) => row.city === "Delray Beach").length, 1);

  const greer = byId.get("news-f52f012a9ef47992");
  assert.equal(news.at(-238).id, greer.id);
  assert.equal(greer.reviewStatus, "published");
  assert.equal(greer.verified, true);
  assert.equal(greer.outcome, "serious_injury");
  assert.equal(greer.severity, "moderate");
  assert.equal(greer.fatalities, 0);
  assert.equal(greer.injured, 1);
  assert.equal(greer.victimName, null);
  assert.equal(greer.driverStatus, "unknown");
  assert.equal(greer.vehicleType, null);
  assert.equal(greer.crashType, "intersection");
  assert.equal(greer.roadwayType, "North Main Street");
  assert.equal(greer.lighting, "daylight");
  assert.equal(greer.city, "Greer");
  assert.equal(greer.stateCode, "SC");
  assert.equal(greer.region, "South");
  assert.equal(greer.occurredOn, "2026-12-16");
  assert.equal(greer.latitude, 34.93873);
  assert.equal(greer.longitude, -82.22721);
  assert.match(greer.summary, /8:15 a\.m\./);
  assert.match(greer.summary, /postal carrier/);
  assert.match(greer.summary, /not life-threatening/);
  assert.match(greer.context, /motor vehicle/);
  assert.match(greer.context, /Census Bureau/);
  assert.match(greer.context, /N MAIN ST & E POINSETT ST/);
  assert.equal(greer.sourceName, "FOX Carolina");
  assert.equal(news.filter((row) => row.city === "Greer").length, 1);

  const limestone = byId.get("news-74ec597b8749f627");
  assert.equal(news.at(-237).id, limestone.id);
  assert.equal(limestone.reviewStatus, "published");
  assert.equal(limestone.verified, true);
  assert.equal(limestone.outcome, "serious_injury");
  assert.equal(limestone.severity, "moderate");
  assert.equal(limestone.fatalities, 0);
  assert.equal(limestone.injured, 1);
  assert.equal(limestone.victimName, null);
  assert.equal(limestone.driverStatus, "unknown");
  assert.equal(limestone.vehicleType, "car");
  assert.equal(limestone.crashType, "other");
  assert.equal(limestone.roadwayType, "Huntsville Brownsferry Road");
  assert.equal(limestone.lighting, "dark");
  assert.equal(limestone.city, "Madison");
  assert.equal(limestone.stateCode, "AL");
  assert.equal(limestone.region, "South");
  assert.equal(limestone.occurredOn, "2026-12-16");
  assert.equal(limestone.datePrecision, "day");
  assert.equal(limestone.locationPrecision, "town");
  assert.equal(limestone.latitude, 34.72952);
  assert.equal(limestone.longitude, -86.83847);
  assert.match(limestone.summary, /7 p\.m\./);
  assert.match(limestone.summary, /Limestone County/);
  assert.match(limestone.summary, /27103/);
  assert.match(limestone.context, /Rocket City Now/);
  assert.match(limestone.context, /does not print a calendar date/);
  assert.match(limestone.context, /Census Bureau/);
  assert.match(limestone.context, /27103 HUNTSVILLE BROWNSFERRY RD/);
  assert.equal(limestone.sourceName, "WAFF");
  assert.equal(news.filter((row) => /Huntsville Brownsferry/.test(row.roadwayType || "")).length, 1);

  assert.equal(
    news.filter((row) => row.stateCode === "NY" && /Wall Street/.test(`${row.title} ${row.summary}`)).length,
    0,
  );
  assert.equal(news.filter((row) => row.victimName === "Hong Huang").length, 1);
  assert.equal(news.filter((row) => row.victimName === "Benjamin Lanier").length, 1);
  assert.equal(byId.get("news-e3ba7535718bae11").reviewStatus, "pending");
  assert.match(
    byId.get("news-e3ba7535718bae11").context,
    /^Pending because no report states that the bicyclist was injured/,
  );
  assert.equal(news.filter((row) => row.city === "North Aurora").length, 0);

  const filed = [jacksonville, pontiac, tampa, kalamazoo, goodyear, delray, greer, limestone];
  assert.equal(filed.filter((row) => row.reviewStatus === "published").length, 8);
  assert.equal(filed.filter((row) => row.outcome === "killed").length, 2);
  assert.ok(filed.every((row) => row.verified === true && row.ingestSource === "news"));
  assert.ok(filed.every((row) => row.datePrecision === "day" && row.locationPrecision === "town"));
  assert.ok(filed.every((row) => row.helmet === "unknown"));
  assert.equal(news.filter((row) => row.reviewStatus === "published").length, 348);
  assert.equal(news.filter((row) => row.reviewStatus === "pending").length, 222);
  assert.equal(news.length, 570);
  const ids = new Set(news.map((row) => row.id));
  assert.equal(ids.size, news.length);
  const prepared = prepareImports(root);
  for (const row of filed) {
    assert.ok(
      prepared.news.some((item) => item.id === row.id),
      row.id,
    );
  }
});

test("Dec 18 2026 desk sweep publishes four injuries and the Princeton death", () => {
  const news = JSON.parse(readFileSync(join(root, "data/crash-imports/news.json"), "utf8"));
  const byId = new Map(news.map((row) => [row.id, row]));

  const cedar = byId.get("news-cba64d184c10fec7");
  assert.equal(news.at(-236).id, cedar.id);
  assert.equal(cedar.reviewStatus, "published");
  assert.equal(cedar.verified, true);
  assert.equal(cedar.outcome, "serious_injury");
  assert.equal(cedar.severity, "moderate");
  assert.equal(cedar.fatalities, 0);
  assert.equal(cedar.injured, 1);
  assert.equal(cedar.victimName, null);
  assert.equal(cedar.driverStatus, "at_scene");
  assert.equal(cedar.vehicleType, null);
  assert.equal(cedar.crashType, "hit-from-behind");
  assert.equal(cedar.roadwayType, "Wiley Boulevard SW");
  assert.equal(cedar.lighting, "dark");
  assert.equal(cedar.city, "Cedar Rapids");
  assert.equal(cedar.stateCode, "IA");
  assert.equal(cedar.region, "Midwest");
  assert.equal(cedar.occurredOn, "2026-12-17");
  assert.equal(cedar.datePrecision, "day");
  assert.equal(cedar.locationPrecision, "town");
  assert.equal(cedar.latitude, 41.95657);
  assert.equal(cedar.longitude, -91.72585);
  assert.match(cedar.summary, /6:23 a\.m\./);
  assert.match(cedar.summary, /non-life-threatening/);
  assert.match(cedar.summary, /without lighting/);
  assert.match(cedar.context, /Wilson Ave SW/);
  assert.match(cedar.context, /3rd Avenue SE/);
  assert.match(cedar.context, /Census Bureau/);
  assert.equal(cedar.sourceName, "The Gazette");
  assert.equal(
    cedar.sourceUrl,
    "https://www.thegazette.com/news/crime-and-courts/cyclist-injured-after-being-hit-by-vehicle-in-cedar-rapids/article_26b7934e-b2bb-4ceb-8d15-3f59eef66f55.html",
  );
  assert.equal(
    news.filter((row) => row.city === "Cedar Rapids" && row.occurredOn === "2026-12-17").length,
    1,
  );
  assert.equal(
    news.filter((row) => row.city === "Cedar Rapids" && row.occurredOn === "2026-12-12").length,
    1,
  );
  assert.notEqual(cedar.id, "news-851b8a2f21f628e3");

  const fremont = byId.get("news-0f5d98e06fa0fcba");
  assert.equal(news.at(-235).id, fremont.id);
  assert.equal(fremont.reviewStatus, "published");
  assert.equal(fremont.verified, true);
  assert.equal(fremont.outcome, "serious_injury");
  assert.equal(fremont.severity, "high");
  assert.equal(fremont.fatalities, 0);
  assert.equal(fremont.injured, 1);
  assert.equal(fremont.victimName, null);
  assert.equal(fremont.driverStatus, "fled");
  assert.equal(fremont.vehicleType, "car");
  assert.equal(fremont.crashType, "hit-and-run");
  assert.equal(fremont.roadwayType, "Decoto Road");
  assert.equal(fremont.lighting, "daylight");
  assert.equal(fremont.city, "Fremont");
  assert.equal(fremont.stateCode, "CA");
  assert.equal(fremont.region, "West");
  assert.equal(fremont.occurredOn, "2026-12-17");
  assert.equal(fremont.latitude, 37.56446);
  assert.equal(fremont.longitude, -122.03767);
  assert.match(fremont.summary, /8:17 a\.m\./);
  assert.match(fremont.summary, /no license plate/);
  assert.match(fremont.context, /Marina Boulevard/);
  assert.match(fremont.context, /OpenStreetMap/);
  assert.match(fremont.context, /Nimitz Freeway/);
  assert.equal(fremont.sourceName, "Patch");
  assert.equal(
    fremont.sourceUrl,
    "https://patch.com/california/fremont/bicyclist-injured-fremont-hit-run-chp",
  );
  assert.equal(news.filter((row) => row.city === "Fremont").length, 1);

  const laMonte = byId.get("news-919571626793f159");
  assert.equal(news.at(-234).id, laMonte.id);
  assert.equal(laMonte.reviewStatus, "published");
  assert.equal(laMonte.verified, true);
  assert.equal(laMonte.outcome, "serious_injury");
  assert.equal(laMonte.severity, "high");
  assert.equal(laMonte.fatalities, 0);
  assert.equal(laMonte.injured, 2);
  assert.equal(laMonte.victimName, null);
  assert.equal(laMonte.victimAgeBand, "10\u201319");
  assert.equal(laMonte.driverStatus, "at_scene");
  assert.equal(laMonte.vehicleType, "pickup");
  assert.equal(laMonte.crashType, "intersection");
  assert.equal(laMonte.roadwayType, "South Walnut Street");
  assert.equal(laMonte.lighting, "dark");
  assert.equal(laMonte.city, "La Monte");
  assert.equal(laMonte.stateCode, "MO");
  assert.equal(laMonte.region, "Midwest");
  assert.equal(laMonte.occurredOn, "2026-12-17");
  assert.equal(laMonte.latitude, 38.77442);
  assert.equal(laMonte.longitude, -93.42566);
  assert.match(laMonte.summary, /just after 6 p\.m\./);
  assert.match(laMonte.summary, /Sedalia/);
  assert.match(laMonte.summary, /14-year-old/);
  assert.match(laMonte.summary, /15-year-old/);
  assert.match(laMonte.context, /safety gear/);
  assert.match(laMonte.context, /S WALNUT ST & W PINE ST/);
  assert.match(laMonte.context, /Census Bureau/);
  assert.equal(laMonte.sourceName, "KMMO");
  assert.equal(news.filter((row) => row.city === "La Monte").length, 1);

  const longmont = byId.get("news-9087e208aa10e1d2");
  assert.equal(news.at(-233).id, longmont.id);
  assert.equal(longmont.reviewStatus, "published");
  assert.equal(longmont.verified, true);
  assert.equal(longmont.outcome, "serious_injury");
  assert.equal(longmont.severity, "high");
  assert.equal(longmont.fatalities, 0);
  assert.equal(longmont.injured, 1);
  assert.equal(longmont.victimName, null);
  assert.equal(longmont.victimAgeBand, "10\u201319");
  assert.equal(longmont.driverStatus, "unknown");
  assert.equal(longmont.vehicleType, null);
  assert.equal(longmont.crashType, "intersection");
  assert.equal(longmont.roadwayType, "10th Avenue");
  assert.equal(longmont.lighting, "daylight");
  assert.equal(longmont.city, "Longmont");
  assert.equal(longmont.stateCode, "CO");
  assert.equal(longmont.region, "West");
  assert.equal(longmont.occurredOn, "2026-12-15");
  assert.equal(longmont.datePrecision, "day");
  assert.equal(longmont.locationPrecision, "town");
  assert.equal(longmont.latitude, 40.17581);
  assert.equal(longmont.longitude, -105.10982);
  assert.match(longmont.summary, /4 p\.m\./);
  assert.match(longmont.summary, /Tracey Hewson/);
  assert.match(longmont.summary, /Gay Street/);
  assert.match(longmont.context, /Dec\. 15/);
  assert.match(longmont.context, /10TH AVE & GAY ST/);
  assert.match(longmont.context, /Census Bureau/);
  assert.equal(longmont.sourceName, "Longmont Times-Call");
  assert.equal(
    longmont.sourceUrl,
    "https://www.timescall.com/2026/12/16/ebike-crash-longmont/",
  );
  assert.equal(news.filter((row) => row.city === "Longmont").length, 2);

  const king = byId.get("news-baf6ef3a57341d1f");
  assert.equal(king.reviewStatus, "published");
  assert.equal(king.verified, true);
  assert.equal(king.outcome, "killed");
  assert.equal(king.severity, "critical");
  assert.equal(king.fatalities, 1);
  assert.equal(king.injured, 0);
  assert.equal(king.victimName, "Olivia King");
  assert.equal(king.city, "Princeton");
  assert.equal(king.stateCode, "IN");
  assert.equal(king.occurredOn, "2026-12-09");
  assert.match(king.summary, /life support/);
  assert.match(king.summary, /organs were donated/);
  assert.match(king.context, /crash date stays Dec\. 9/);
  assert.match(king.title, /Olivia King killed/);
  assert.equal(news.filter((row) => row.victimName === "Olivia King").length, 1);

  assert.equal(news.filter((row) => row.victimName === "Jeremy Blauss").length, 1);
  assert.equal(
    news.filter((row) => /Friendship Avenue/.test(`${row.title} ${row.summary}`)).length,
    1,
  );
  assert.equal(news.filter((row) => row.city === "North Highlands").length, 1);

  const filed18 = [cedar, fremont, laMonte, longmont];
  assert.equal(filed18.filter((row) => row.reviewStatus === "published").length, 4);
  assert.equal(filed18.filter((row) => row.outcome === "killed").length, 0);
  assert.ok(filed18.every((row) => row.verified === true && row.ingestSource === "news"));
  assert.ok(filed18.every((row) => row.datePrecision === "day" && row.locationPrecision === "town"));
  assert.ok(filed18.every((row) => row.helmet === "unknown"));
  assert.equal(news.filter((row) => row.reviewStatus === "published").length, 348);
  assert.equal(news.filter((row) => row.reviewStatus === "pending").length, 222);
  assert.equal(news.length, 570);
  const ids18 = new Set(news.map((row) => row.id));
  assert.equal(ids18.size, news.length);
  const prepared18 = prepareImports(root);
  for (const row of [...filed18, king]) {
    assert.ok(
      prepared18.news.some((item) => item.id === row.id),
      row.id,
    );
  }
});

test("Dec 19 2026 desk sweep publishes nine crashes and queues Upper Allen", () => {
  const news = JSON.parse(readFileSync(join(root, "data/crash-imports/news.json"), "utf8"));
  const byId = new Map(news.map((row) => [row.id, row]));

  const moss = byId.get("news-a114e07e9c7b2dc2");
  assert.equal(news.at(-232).id, moss.id);
  assert.equal(moss.reviewStatus, "published");
  assert.equal(moss.verified, true);
  assert.equal(moss.outcome, "killed");
  assert.equal(moss.severity, "critical");
  assert.equal(moss.fatalities, 1);
  assert.equal(moss.injured, 0);
  assert.equal(moss.victimName, null);
  assert.equal(moss.driverStatus, "unknown");
  assert.equal(moss.vehicleType, "truck");
  assert.equal(moss.crashType, "hit-from-behind");
  assert.equal(moss.roadwayType, "Pinecone Drive");
  assert.equal(moss.lighting, "dark");
  assert.equal(moss.city, "Moss Bluff");
  assert.equal(moss.stateCode, "LA");
  assert.equal(moss.region, "South");
  assert.equal(moss.occurredOn, "2026-12-18");
  assert.equal(moss.datePrecision, "day");
  assert.equal(moss.locationPrecision, "town");
  assert.equal(moss.latitude, 30.31596);
  assert.equal(moss.longitude, -93.21667);
  assert.match(moss.summary, /6 a\.m\./);
  assert.match(moss.summary, /Holly Vale/);
  assert.match(moss.context, /Pinecone Road/);
  assert.match(moss.context, /HOLLYVALE DR/);
  assert.match(moss.context, /Census Bureau/);
  assert.equal(moss.sourceName, "KPLC");
  assert.equal(
    moss.sourceUrl,
    "https://www.kplctv.com/2026/12/18/bicyclist-hit-by-delivery-truck-killed-moss-bluff/",
  );
  assert.equal(news.filter((row) => row.city === "Moss Bluff").length, 1);

  const kennedy = byId.get("news-9251fd3b610e8431");
  assert.equal(news.at(-231).id, kennedy.id);
  assert.equal(kennedy.reviewStatus, "published");
  assert.equal(kennedy.verified, true);
  assert.equal(kennedy.outcome, "killed");
  assert.equal(kennedy.fatalities, 1);
  assert.equal(kennedy.injured, 0);
  assert.equal(kennedy.victimName, "Raymond Kennedy");
  assert.equal(kennedy.victimAgeBand, "60\u201369");
  assert.equal(kennedy.vehicleType, "Chevrolet Tahoe");
  assert.equal(kennedy.roadwayType, "94th Avenue North");
  assert.equal(kennedy.lighting, "daylight");
  assert.equal(kennedy.city, "St. Petersburg");
  assert.equal(kennedy.stateCode, "FL");
  assert.equal(kennedy.occurredOn, "2026-12-15");
  assert.equal(kennedy.latitude, 27.85751);
  assert.equal(kennedy.longitude, -82.64696);
  assert.match(kennedy.summary, /shortly before 5 p\.m\./);
  assert.match(kennedy.summary, /Dec\. 17/);
  assert.match(kennedy.context, /4:48 p\.m\./);
  assert.match(kennedy.context, /crash date stays Dec\. 15/);
  assert.match(kennedy.context, /9TH ST N/);
  assert.equal(kennedy.sourceName, "Tampa Free Press");
  assert.equal(news.filter((row) => row.victimName === "Raymond Kennedy").length, 1);

  const hartsville = byId.get("news-421faf270ac83783");
  assert.equal(news.at(-230).id, hartsville.id);
  assert.equal(hartsville.reviewStatus, "published");
  assert.equal(hartsville.verified, true);
  assert.equal(hartsville.outcome, "killed");
  assert.equal(hartsville.fatalities, 1);
  assert.equal(hartsville.victimName, null);
  assert.equal(hartsville.vehicleType, "car");
  assert.equal(hartsville.roadwayType, "Ousleydale Road");
  assert.equal(hartsville.lighting, "daylight");
  assert.equal(hartsville.city, "Hartsville");
  assert.equal(hartsville.stateCode, "SC");
  assert.equal(hartsville.occurredOn, "2026-12-18");
  assert.equal(hartsville.latitude, 34.42625);
  assert.equal(hartsville.longitude, -80.07259);
  assert.match(hartsville.summary, /Friday afternoon/);
  assert.match(hartsville.summary, /Todd Hardee/);
  assert.match(hartsville.context, /OpenStreetMap/);
  assert.equal(hartsville.sourceName, "WPDE");
  assert.equal(news.filter((row) => row.city === "Hartsville").length, 1);

  const hopkins = byId.get("news-e1891238ed155e55");
  assert.equal(news.at(-229).id, hopkins.id);
  assert.equal(hopkins.reviewStatus, "published");
  assert.equal(hopkins.verified, true);
  assert.equal(hopkins.outcome, "killed");
  assert.equal(hopkins.fatalities, 1);
  assert.equal(hopkins.victimName, "Robert James Hopkins");
  assert.equal(hopkins.victimAgeBand, "20\u201329");
  assert.equal(hopkins.crashType, "intersection");
  assert.equal(hopkins.roadwayType, "Edgemont Avenue");
  assert.equal(hopkins.lighting, "dark");
  assert.equal(hopkins.city, "Spartanburg");
  assert.equal(hopkins.stateCode, "SC");
  assert.equal(hopkins.occurredOn, "2026-12-17");
  assert.equal(hopkins.latitude, 34.93747);
  assert.equal(hopkins.longitude, -82.02386);
  assert.match(hopkins.summary, /8:05 a\.m\./);
  assert.match(hopkins.summary, /safety gear/);
  assert.match(hopkins.context, /crash date stays Dec\. 17/);
  assert.match(hopkins.context, /Abernathy Highway/);
  assert.equal(hopkins.sourceName, "CrashDaily");
  assert.equal(news.filter((row) => row.victimName === "Robert James Hopkins").length, 1);

  const houston = byId.get("news-cef813fba6ef3466");
  assert.equal(news.at(-228).id, houston.id);
  assert.equal(houston.reviewStatus, "published");
  assert.equal(houston.verified, true);
  assert.equal(houston.outcome, "serious_injury");
  assert.equal(houston.severity, "critical");
  assert.equal(houston.fatalities, 0);
  assert.equal(houston.injured, 1);
  assert.equal(houston.victimName, null);
  assert.equal(houston.driverStatus, "at_scene");
  assert.equal(houston.vehicleType, null);
  assert.equal(houston.roadwayType, "Buffalo Speedway");
  assert.equal(houston.lighting, "dark");
  assert.equal(houston.city, "Houston");
  assert.equal(houston.stateCode, "TX");
  assert.equal(houston.occurredOn, "2026-12-18");
  assert.equal(houston.latitude, 29.67659);
  assert.equal(houston.longitude, -95.42476);
  assert.match(houston.summary, /9900 block/);
  assert.match(houston.summary, /40s or 50s/);
  assert.match(houston.context, /Friday morning/);
  assert.match(houston.context, /no source printed Thursday/i);
  assert.match(houston.context, /9900 BUFFALO SPEEDWAY/);
  assert.equal(houston.sourceName, "ABC13");
  assert.equal(news.filter((row) => row.city === "Houston" && row.occurredOn === "2026-12-18").length, 1);

  const schlangen = byId.get("news-e48ef7bd560ab499");
  assert.equal(news.at(-227).id, schlangen.id);
  assert.equal(schlangen.reviewStatus, "published");
  assert.equal(schlangen.verified, true);
  assert.equal(schlangen.outcome, "serious_injury");
  assert.equal(schlangen.severity, "low");
  assert.equal(schlangen.injured, 1);
  assert.equal(schlangen.victimName, "Roger Schlangen");
  assert.equal(schlangen.victimAgeBand, "70\u201379");
  assert.equal(schlangen.driverStatus, "at_scene");
  assert.equal(schlangen.vehicleType, "SUV");
  assert.equal(schlangen.roadwayType, "County Road 23");
  assert.equal(schlangen.lighting, "daylight");
  assert.equal(schlangen.city, "Munson Township");
  assert.equal(schlangen.stateCode, "MN");
  assert.equal(schlangen.region, "Midwest");
  assert.equal(schlangen.occurredOn, "2026-12-17");
  assert.equal(schlangen.latitude, 45.48444);
  assert.equal(schlangen.longitude, -94.58713);
  assert.match(schlangen.summary, /8:42 a\.m\./);
  assert.match(schlangen.summary, /minor injuries/);
  assert.match(schlangen.context, /25110 CO RD 23/);
  assert.equal(schlangen.sourceName, "St. Cloud Times");
  assert.equal(news.filter((row) => row.victimName === "Roger Schlangen").length, 1);

  const robins = byId.get("news-d87b55281386eab5");
  assert.equal(news.at(-226).id, robins.id);
  assert.equal(robins.reviewStatus, "published");
  assert.equal(robins.verified, true);
  assert.equal(robins.outcome, "serious_injury");
  assert.equal(robins.severity, "high");
  assert.equal(robins.injured, 1);
  assert.equal(robins.victimName, "Jesse Robins");
  assert.equal(robins.vehicleType, "pickup");
  assert.equal(robins.roadwayType, "East National Avenue");
  assert.equal(robins.lighting, "dark");
  assert.equal(robins.city, "West Terre Haute");
  assert.equal(robins.stateCode, "IN");
  assert.equal(robins.occurredOn, "2026-12-18");
  assert.equal(robins.latitude, 39.46799);
  assert.equal(robins.longitude, -87.44001);
  assert.match(robins.summary, /Friday morning/);
  assert.match(robins.summary, /severe injuries/);
  assert.match(robins.context, /Paris Avenue/);
  assert.match(robins.context, /OpenStreetMap/);
  assert.equal(robins.sourceName, "Tribune-Star");
  assert.equal(news.filter((row) => row.victimName === "Jesse Robins").length, 1);

  const linda = byId.get("news-adfea18e959006c8");
  assert.equal(news.at(-225).id, linda.id);
  assert.equal(linda.reviewStatus, "published");
  assert.equal(linda.verified, true);
  assert.equal(linda.outcome, "serious_injury");
  assert.equal(linda.severity, "high");
  assert.equal(linda.injured, 1);
  assert.equal(linda.victimName, null);
  assert.equal(linda.crashType, "intersection");
  assert.equal(linda.roadwayType, "Lindhurst Avenue");
  assert.equal(linda.lighting, "daylight");
  assert.equal(linda.city, "Linda");
  assert.equal(linda.stateCode, "CA");
  assert.equal(linda.region, "West");
  assert.equal(linda.occurredOn, "2026-12-18");
  assert.equal(linda.latitude, 39.12196);
  assert.equal(linda.longitude, -121.56637);
  assert.match(linda.summary, /8:22 a\.m\./);
  assert.match(linda.summary, /Hammonton Road West/);
  assert.match(linda.context, /CHP log/);
  assert.match(linda.context, /LINDHURST AVE & HAMMONTON RD W/);
  assert.equal(linda.sourceName, "Johnson Attorneys Group");
  assert.equal(news.filter((row) => row.city === "Linda").length, 1);

  const cortez = byId.get("news-3891f31fb6fee587");
  assert.equal(news.at(-224).id, cortez.id);
  assert.equal(cortez.reviewStatus, "published");
  assert.equal(cortez.verified, true);
  assert.equal(cortez.outcome, "serious_injury");
  assert.equal(cortez.severity, "low");
  assert.equal(cortez.injured, 1);
  assert.equal(cortez.victimName, "Juan Cortez");
  assert.equal(cortez.victimAgeBand, "50\u201359");
  assert.equal(cortez.driverStatus, "charged");
  assert.equal(cortez.vehicleType, "Genesis GV70");
  assert.equal(cortez.roadwayType, "Harding Highway");
  assert.equal(cortez.lighting, "dark");
  assert.equal(cortez.city, "Bath Township");
  assert.equal(cortez.stateCode, "OH");
  assert.equal(cortez.occurredOn, "2026-12-11");
  assert.equal(cortez.latitude, 40.73071);
  assert.equal(cortez.longitude, -84.07203);
  assert.match(cortez.summary, /7:50 p\.m\./);
  assert.match(cortez.summary, /possible injury/);
  assert.match(cortez.context, /of Lima/);
  assert.match(cortez.summary, /near Lima/);
  assert.match(cortez.context, /EASTERN AVE & HARDING HWY/);
  assert.equal(cortez.sourceName, "LimaOhio.com");
  assert.equal(news.filter((row) => row.victimName === "Juan Cortez").length, 1);

  const upperAllen = byId.get("news-aecf4d932b1ab6d0");
  assert.equal(news.at(-223).id, upperAllen.id);
  assert.equal(upperAllen.reviewStatus, "pending");
  assert.equal(upperAllen.verified, false);
  assert.equal(upperAllen.outcome, "serious_injury");
  assert.equal(upperAllen.injured, 1);
  assert.equal(upperAllen.fatalities, 0);
  assert.equal(upperAllen.victimName, null);
  assert.equal(upperAllen.driverStatus, "at_scene");
  assert.equal(upperAllen.vehicleType, "SUV");
  assert.equal(upperAllen.crashType, "left-cross");
  assert.equal(upperAllen.roadwayType, "South Market Street");
  assert.equal(upperAllen.lighting, "daylight");
  assert.equal(upperAllen.city, "Upper Allen Township");
  assert.equal(upperAllen.stateCode, "PA");
  assert.equal(upperAllen.occurredOn, "2026-12-15");
  assert.equal(upperAllen.latitude, 40.20413);
  assert.equal(upperAllen.longitude, -77.00205);
  assert.match(upperAllen.summary, /8 a\.m\./);
  assert.match(upperAllen.summary, /No injury was stated/);
  assert.match(upperAllen.context, /^Pending because the injury is not stated/);
  assert.match(upperAllen.context, /news-5a71de060e0081a9/);
  assert.match(upperAllen.context, /UAT20261200292/);
  assert.equal(upperAllen.sourceName, "Newport Dispatch");
  assert.equal(
    news.filter((row) => row.city === "Upper Allen Township").length,
    2,
  );
  assert.equal(byId.get("news-5a71de060e0081a9").occurredOn, "2026-12-08");
  assert.equal(byId.get("news-5a71de060e0081a9").reviewStatus, "published");

  assert.equal(news.filter((row) => row.victimName === "Olivia King").length, 1);
  assert.equal(news.filter((row) => row.city === "Cedar Rapids" && row.occurredOn === "2026-12-17").length, 1);
  assert.equal(news.filter((row) => /Friendship Avenue/.test(`${row.title} ${row.summary}`)).length, 1);
  assert.equal(news.filter((row) => row.city === "North Highlands").length, 1);
  assert.equal(news.filter((row) => row.city === "North Aurora").length, 0);

  const filed19 = [moss, kennedy, hartsville, hopkins, houston, schlangen, robins, linda, cortez];
  assert.equal(filed19.filter((row) => row.reviewStatus === "published").length, 9);
  assert.equal(filed19.filter((row) => row.outcome === "killed").length, 4);
  assert.ok(filed19.every((row) => row.verified === true && row.ingestSource === "news"));
  assert.ok(filed19.every((row) => row.datePrecision === "day" && row.locationPrecision === "town"));
  assert.ok(filed19.every((row) => row.helmet === "unknown"));
  assert.equal(upperAllen.reviewStatus, "pending");
  assert.equal(news.filter((row) => row.reviewStatus === "published").length, 348);
  assert.equal(news.filter((row) => row.reviewStatus === "pending").length, 222);
  assert.equal(news.length, 570);
  const ids19 = new Set(news.map((row) => row.id));
  assert.equal(ids19.size, news.length);
  const prepared19 = prepareImports(root);
  for (const row of [...filed19, upperAllen]) {
    assert.ok(
      prepared19.news.some((item) => item.id === row.id),
      row.id,
    );
  }
});

test("Dec 20 2026 desk sweep publishes eight crashes and queues four scanner headlines", () => {
  const news = JSON.parse(readFileSync(join(root, "data/crash-imports/news.json"), "utf8"));
  const byId = new Map(news.map((row) => [row.id, row]));

  const joliet = byId.get("news-5f7962d3d8c25239");
  assert.equal(news.at(-222).id, joliet.id);
  assert.equal(joliet.reviewStatus, "published");
  assert.equal(joliet.verified, true);
  assert.equal(joliet.outcome, "serious_injury");
  assert.equal(joliet.severity, "critical");
  assert.equal(joliet.fatalities, 0);
  assert.equal(joliet.injured, 1);
  assert.equal(joliet.victimName, null);
  assert.equal(joliet.victimAgeBand, "40–49");
  assert.equal(joliet.driverStatus, "fled");
  assert.equal(joliet.vehicleType, "SUV");
  assert.equal(joliet.crashType, "hit-and-run");
  assert.equal(joliet.roadwayType, "Washington Street");
  assert.equal(joliet.lighting, "dark");
  assert.equal(joliet.city, "Joliet");
  assert.equal(joliet.stateCode, "IL");
  assert.equal(joliet.occurredOn, "2026-12-19");
  assert.equal(joliet.latitude, 41.5242);
  assert.equal(joliet.longitude, -88.07451);
  assert.match(joliet.summary, /5:07 a\.m\./);
  assert.match(joliet.summary, /41-year-old/);
  assert.match(joliet.summary, /Richards Street/);
  assert.match(joliet.context, /E WASHINGTON ST & RICHARDS ST/);
  assert.equal(joliet.sourceName, "Patch");
  assert.equal(news.filter((row) => row.city === "Joliet").length, 1);

  const killeen = byId.get("news-af088274499ad92e");
  assert.equal(news.at(-221).id, killeen.id);
  assert.equal(killeen.reviewStatus, "published");
  assert.equal(killeen.verified, true);
  assert.equal(killeen.outcome, "serious_injury");
  assert.equal(killeen.severity, "high");
  assert.equal(killeen.driverStatus, "charged");
  assert.equal(killeen.vehicleType, "SUV");
  assert.equal(killeen.city, "Killeen");
  assert.equal(killeen.stateCode, "TX");
  assert.equal(killeen.occurredOn, "2026-12-19");
  assert.equal(killeen.latitude, 31.10046);
  assert.equal(killeen.longitude, -97.73969);
  assert.match(killeen.summary, /windshield/);
  assert.match(killeen.summary, /citation/);
  assert.match(killeen.context, /E JASPER DR & FLORENCE RD/);
  assert.equal(killeen.sourceName, "Killeen Daily Herald");
  assert.equal(news.filter((row) => row.city === "Killeen").length, 1);

  const foothills = byId.get("news-10560c938587e16e");
  assert.equal(news.at(-220).id, foothills.id);
  assert.equal(foothills.reviewStatus, "published");
  assert.equal(foothills.verified, true);
  assert.equal(foothills.outcome, "serious_injury");
  assert.equal(foothills.severity, "critical");
  assert.equal(foothills.driverStatus, "at_scene");
  assert.equal(foothills.city, "Catalina Foothills");
  assert.equal(foothills.stateCode, "AZ");
  assert.equal(foothills.occurredOn, "2026-12-19");
  assert.equal(foothills.latitude, 32.30531);
  assert.equal(foothills.longitude, -110.82398);
  assert.match(foothills.summary, /life-threatening/);
  assert.match(foothills.summary, /Starbright/);
  assert.match(foothills.context, /Catalina Foothills/);
  assert.match(foothills.context, /N SABINO CANYON RD & E CORONADO RD/);
  assert.equal(foothills.sourceName, "KOLD");
  assert.equal(news.filter((row) => row.city === "Tucson").length, 0);
  assert.equal(news.filter((row) => row.city === "Catalina Foothills").length, 1);

  const philadelphia = byId.get("news-bab7304bfcce02a5");
  assert.equal(news.at(-219).id, philadelphia.id);
  assert.equal(philadelphia.reviewStatus, "published");
  assert.equal(philadelphia.verified, true);
  assert.equal(philadelphia.outcome, "killed");
  assert.equal(philadelphia.severity, "critical");
  assert.equal(philadelphia.fatalities, 1);
  assert.equal(philadelphia.injured, 0);
  assert.equal(philadelphia.victimAgeBand, "30–39");
  assert.equal(philadelphia.driverStatus, "fled");
  assert.equal(philadelphia.vehicleType, "SUV");
  assert.equal(philadelphia.crashType, "hit-and-run");
  assert.equal(philadelphia.city, "Philadelphia");
  assert.equal(philadelphia.occurredOn, "2026-12-20");
  assert.equal(philadelphia.lighting, "dark");
  assert.equal(philadelphia.latitude, 39.98852);
  assert.equal(philadelphia.longitude, -75.10633);
  assert.match(philadelphia.title, /36-year-old/);
  assert.match(philadelphia.summary, /2:49 a\.m\./);
  assert.match(philadelphia.summary, /Port Richmond/);
  assert.match(philadelphia.context, /4:30 a\.m\./);
  assert.match(philadelphia.context, /West Somerset/);
  assert.match(philadelphia.context, /ARAMINGO AVE & E ALLEGHENY AVE/);
  assert.equal(philadelphia.sourceName, "NBC10 Philadelphia");
  assert.equal(news.filter((row) => /West Somerset/.test(`${row.title} ${row.summary}`)).length, 0);
  assert.equal(news.filter((row) => row.city === "Philadelphia" && row.occurredOn === "2026-12-20").length, 1);

  const cleveland = byId.get("news-a53166cbe6b690a4");
  assert.equal(news.at(-218).id, cleveland.id);
  assert.equal(cleveland.reviewStatus, "published");
  assert.equal(cleveland.verified, true);
  assert.equal(cleveland.outcome, "killed");
  assert.equal(cleveland.severity, "critical");
  assert.equal(cleveland.fatalities, 1);
  assert.equal(cleveland.injured, 0);
  assert.equal(cleveland.victimName, null);
  assert.equal(cleveland.victimAgeBand, "50–59");
  assert.equal(cleveland.driverStatus, "at_scene");
  assert.equal(cleveland.city, "Cleveland");
  assert.equal(cleveland.stateCode, "OH");
  assert.equal(cleveland.occurredOn, "2026-12-19");
  assert.equal(cleveland.latitude, 41.45519);
  assert.equal(cleveland.longitude, -81.59123);
  assert.match(cleveland.summary, /motorized bicycle/);
  assert.match(cleveland.summary, /e-bike/);
  assert.match(cleveland.context, /3800 E 131ST ST/);
  assert.equal(cleveland.sourceName, "WKYC");
  assert.equal(news.filter((row) => row.city === "Cleveland" && row.occurredOn === "2026-12-19").length, 1);
  assert.equal(byId.get("news-b8212b4f13a77c95").occurredOn, "2026-10-18");

  const sarasota = byId.get("news-299534b408f0a140");
  assert.equal(news.at(-217).id, sarasota.id);
  assert.equal(sarasota.reviewStatus, "published");
  assert.equal(sarasota.verified, true);
  assert.equal(sarasota.outcome, "serious_injury");
  assert.equal(sarasota.city, "Sarasota");
  assert.equal(sarasota.occurredOn, "2026-12-18");
  assert.equal(sarasota.roadwayType, "Fruitville Road");
  assert.equal(sarasota.latitude, 27.33735);
  assert.equal(sarasota.longitude, -82.49099);
  assert.match(sarasota.summary, /9:45 a\.m\./);
  assert.match(sarasota.summary, /Midwest/);
  assert.match(sarasota.context, /Nov. 30/);
  assert.match(sarasota.context, /Nov. 7/);
  assert.equal(sarasota.sourceName, "WWSB");
  assert.equal(news.filter((row) => row.city === "Sarasota" && row.roadwayType === "Fruitville Road").length, 4);

  const blauss = byId.get("news-093f42aef3a72a7d");
  assert.equal(news.at(-216).id, blauss.id);
  assert.equal(blauss.reviewStatus, "published");
  assert.equal(blauss.verified, true);
  assert.equal(blauss.outcome, "serious_injury");
  assert.equal(blauss.severity, "critical");
  assert.equal(blauss.victimName, "Jeremy Blauss");
  assert.equal(blauss.vehicleType, "pickup");
  assert.equal(blauss.city, "Port Charlotte");
  assert.equal(blauss.stateCode, "FL");
  assert.equal(blauss.occurredOn, "2026-11-22");
  assert.equal(blauss.lighting, null);
  assert.equal(blauss.latitude, 26.99943);
  assert.equal(blauss.longitude, -82.07121);
  assert.match(blauss.summary, /electric bicycle/);
  assert.match(blauss.summary, /coma/);
  assert.match(blauss.context, /MIDWAY BLVD & BEACON DR/);
  assert.equal(blauss.sourceName, "Daily Sun");
  assert.equal(news.filter((row) => row.victimName === "Jeremy Blauss").length, 1);

  const whitehall = byId.get("news-2c6b6590aaee5478");
  assert.equal(news.at(-215).id, whitehall.id);
  assert.equal(whitehall.reviewStatus, "published");
  assert.equal(whitehall.verified, true);
  assert.equal(whitehall.outcome, "serious_injury");
  assert.equal(whitehall.severity, "critical");
  assert.equal(whitehall.driverStatus, "charged");
  assert.equal(whitehall.vehicleType, "Toyota SUV");
  assert.equal(whitehall.city, "Whitehall");
  assert.equal(whitehall.stateCode, "OH");
  assert.equal(whitehall.occurredOn, "2026-12-18");
  assert.equal(whitehall.lighting, "dark");
  assert.equal(whitehall.latitude, 39.95491);
  assert.equal(whitehall.longitude, -82.85776);
  assert.match(whitehall.summary, /Friday, Dec. 18/);
  assert.match(whitehall.summary, /OVI/);
  assert.match(whitehall.context, /E MAIN ST & FAIRWAY BLVD/);
  assert.equal(whitehall.sourceName, "10TV");
  assert.equal(news.filter((row) => row.city === "Whitehall").length, 1);

  const stockton = byId.get("news-66ad52f4de8ecc6e");
  assert.equal(news.at(-214).id, stockton.id);
  assert.equal(stockton.reviewStatus, "pending");
  assert.equal(stockton.verified, false);
  assert.equal(stockton.datePrecision, "published");
  assert.equal(stockton.occurredOn, "2026-12-19");
  assert.equal(stockton.city, "Stockton");
  assert.match(stockton.context, /^Pending because the injury is not stated/);
  assert.equal(stockton.sourceName, "NewsBreak");

  const largo = byId.get("news-b8bdac4b9d845dce");
  assert.equal(news.at(-213).id, largo.id);
  assert.equal(largo.reviewStatus, "pending");
  assert.equal(largo.verified, false);
  assert.equal(largo.datePrecision, "published");
  assert.equal(largo.occurredOn, "2026-12-19");
  assert.equal(largo.city, "Largo");
  assert.match(largo.context, /^Pending because the injury is not stated/);
  assert.equal(largo.sourceName, "NewsBreak");

  const james = byId.get("news-8322222479ee141c");
  assert.equal(news.at(-212).id, james.id);
  assert.equal(james.reviewStatus, "pending");
  assert.equal(james.verified, false);
  assert.equal(james.datePrecision, "published");
  assert.equal(james.occurredOn, "2026-12-20");
  assert.equal(james.city, "Panama City");
  assert.match(james.context, /^Pending because vehicle involvement and injury are not stated/);
  assert.equal(james.sourceName, "NewsBreak");

  const jinks = byId.get("news-fa8e71a1d5a51319");
  assert.equal(news.at(-211).id, jinks.id);
  assert.equal(jinks.reviewStatus, "pending");
  assert.equal(jinks.verified, false);
  assert.equal(jinks.datePrecision, "published");
  assert.equal(jinks.occurredOn, "2026-12-20");
  assert.equal(jinks.city, "Panama City");
  assert.match(jinks.context, /^Pending because vehicle involvement and injury are not stated/);
  assert.match(jinks.context, /JENKS AVE/);
  assert.equal(jinks.sourceName, "NewsBreak");
  assert.equal(news.filter((row) => row.city === "Panama City" && row.occurredOn === "2026-12-20").length, 2);

  const filed20 = [joliet, killeen, foothills, philadelphia, cleveland, sarasota, blauss, whitehall];
  const pending20 = [stockton, largo, james, jinks];
  assert.equal(filed20.filter((row) => row.reviewStatus === "published").length, 8);
  assert.equal(filed20.filter((row) => row.outcome === "killed").length, 2);
  assert.equal(pending20.filter((row) => row.reviewStatus === "pending").length, 4);
  assert.ok(filed20.every((row) => row.verified === true && row.ingestSource === "news"));
  assert.ok(filed20.every((row) => row.datePrecision === "day" && row.locationPrecision === "town"));
  assert.ok([...filed20, ...pending20].every((row) => row.helmet === "unknown"));
  assert.equal(news.filter((row) => row.reviewStatus === "published").length, 348);
  assert.equal(news.filter((row) => row.reviewStatus === "pending").length, 222);
  assert.equal(news.length, 570);
  const ids20 = new Set(news.map((row) => row.id));
  assert.equal(ids20.size, news.length);
  const prepared20 = prepareImports(root);
  for (const row of [...filed20, ...pending20]) {
    assert.ok(
      prepared20.news.some((item) => item.id === row.id),
      row.id,
    );
  }
});

test("Dec 21 2026 desk sweep publishes two crashes, updates Port Richmond, and queues three scanner headlines", () => {
  const news = JSON.parse(readFileSync(join(root, "data/crash-imports/news.json"), "utf8"));
  const byId = new Map(news.map((row) => [row.id, row]));

  const dayton = byId.get("news-6ed5eae3f534beec");
  assert.equal(news.at(-210).id, dayton.id);
  assert.equal(dayton.reviewStatus, "published");
  assert.equal(dayton.verified, true);
  assert.equal(dayton.outcome, "killed");
  assert.equal(dayton.severity, "critical");
  assert.equal(dayton.fatalities, 1);
  assert.equal(dayton.injured, 0);
  assert.equal(dayton.victimName, "Gregory Lawson");
  assert.equal(dayton.victimAgeBand, "60–69");
  assert.equal(dayton.helmet, "no");
  assert.equal(dayton.driverStatus, "at_scene");
  assert.equal(dayton.vehicleType, "pickup");
  assert.equal(dayton.crashType, "intersection");
  assert.equal(dayton.city, "Dayton");
  assert.equal(dayton.stateCode, "OH");
  assert.equal(dayton.occurredOn, "2026-12-20");
  assert.equal(dayton.lighting, "daylight");
  assert.equal(dayton.latitude, 39.76166);
  assert.equal(dayton.longitude, -84.19681);
  assert.match(dayton.summary, /1:41 p\.m\./);
  assert.match(dayton.summary, /61-year-old/);
  assert.match(dayton.summary, /F-350/);
  assert.match(dayton.summary, /Miami Valley Hospital/);
  assert.match(dayton.context, /helmet/);
  assert.match(dayton.context, /N PERRY ST & W 1ST ST/);
  assert.equal(dayton.sourceName, "WHIO");
  assert.equal(news.filter((row) => row.city === "Dayton").length, 1);

  const jaxBeach = byId.get("news-b4a1e56d2910544d");
  assert.equal(news.at(-209).id, jaxBeach.id);
  assert.equal(jaxBeach.reviewStatus, "published");
  assert.equal(jaxBeach.verified, true);
  assert.equal(jaxBeach.outcome, "killed");
  assert.equal(jaxBeach.severity, "critical");
  assert.equal(jaxBeach.fatalities, 1);
  assert.equal(jaxBeach.injured, 0);
  assert.equal(jaxBeach.victimName, null);
  assert.equal(jaxBeach.vehicleType, "truck");
  assert.equal(jaxBeach.city, "Jacksonville Beach");
  assert.equal(jaxBeach.stateCode, "FL");
  assert.equal(jaxBeach.occurredOn, "2026-12-20");
  assert.equal(jaxBeach.lighting, "dark");
  assert.equal(jaxBeach.latitude, 30.28432);
  assert.equal(jaxBeach.longitude, -81.39105);
  assert.match(jaxBeach.summary, /3rd Street South/);
  assert.match(jaxBeach.context, /pedestrian/);
  assert.match(jaxBeach.context, /400 3RD ST S/);
  assert.equal(jaxBeach.sourceName, "Action News Jax");
  assert.equal(news.filter((row) => row.city === "Jacksonville Beach").length, 1);

  const philadelphia = byId.get("news-bab7304bfcce02a5");
  assert.equal(philadelphia.reviewStatus, "published");
  assert.equal(philadelphia.outcome, "killed");
  assert.equal(philadelphia.fatalities, 1);
  assert.equal(philadelphia.driverStatus, "fled");
  assert.equal(philadelphia.vehicleType, "SUV");

  const binghamton = byId.get("news-55a886254d54d2d7");
  assert.equal(news.at(-208).id, binghamton.id);
  assert.equal(binghamton.reviewStatus, "pending");
  assert.equal(binghamton.verified, false);
  assert.equal(binghamton.datePrecision, "published");
  assert.equal(binghamton.occurredOn, "2026-12-20");
  assert.equal(binghamton.city, "Binghamton");
  assert.equal(binghamton.victimAgeBand, "20–29");
  assert.equal(binghamton.latitude, 42.16976);
  assert.equal(binghamton.longitude, -75.88646);
  assert.match(binghamton.context, /^Pending because the only accounts are scanner headlines/);
  assert.match(binghamton.context, /1458 STATE RTE 12/);
  assert.equal(binghamton.sourceName, "NewsBreak");

  const shingle = byId.get("news-8182e517be9418cf");
  assert.equal(news.at(-207).id, shingle.id);
  assert.equal(shingle.reviewStatus, "pending");
  assert.equal(shingle.verified, false);
  assert.equal(shingle.datePrecision, "published");
  assert.equal(shingle.occurredOn, "2026-12-20");
  assert.equal(shingle.city, "Shingle Springs");
  assert.match(shingle.context, /^Pending because no motor vehicle and no injury are stated/);
  assert.match(shingle.context, /TROTTER LN & HILLWOOD DR/);
  assert.equal(shingle.sourceName, "NewsBreak");

  const oxford = byId.get("news-3cec59d008379db3");
  assert.equal(news.at(-206).id, oxford.id);
  assert.equal(oxford.reviewStatus, "pending");
  assert.equal(oxford.verified, false);
  assert.equal(oxford.datePrecision, "published");
  assert.equal(oxford.occurredOn, "2026-12-20");
  assert.equal(oxford.city, "Oxford");
  assert.equal(oxford.stateCode, "MA");
  assert.match(oxford.context, /^Pending because the injury is not stated/);
  assert.match(oxford.context, /MAIN ST & SUTTON AVE/);
  assert.equal(oxford.sourceName, "NewsBreak");

  const filed21 = [dayton, jaxBeach];
  const pending21 = [binghamton, shingle, oxford];
  assert.equal(filed21.filter((row) => row.reviewStatus === "published").length, 2);
  assert.equal(filed21.filter((row) => row.outcome === "killed").length, 2);
  assert.equal(pending21.filter((row) => row.reviewStatus === "pending").length, 3);
  assert.ok(filed21.every((row) => row.verified === true && row.ingestSource === "news"));
  assert.ok(filed21.every((row) => row.datePrecision === "day" && row.locationPrecision === "town"));
  assert.equal(news.filter((row) => row.reviewStatus === "published").length, 348);
  assert.equal(news.filter((row) => row.reviewStatus === "pending").length, 222);
  assert.equal(news.length, 570);
  const ids21 = new Set(news.map((row) => row.id));
  assert.equal(ids21.size, news.length);
  const prepared21 = prepareImports(root);
  for (const row of [...filed21, philadelphia, ...pending21]) {
    assert.ok(
      prepared21.news.some((item) => item.id === row.id),
      row.id,
    );
  }
});

test("Dec 22 2026 desk sweep publishes seven crashes, updates Dayton, and queues scanner headlines", () => {
  const news = JSON.parse(readFileSync(join(root, "data/crash-imports/news.json"), "utf8"));
  const byId = new Map(news.map((row) => [row.id, row]));

  const dayton = byId.get("news-6ed5eae3f534beec");
  assert.equal(dayton.reviewStatus, "published");
  assert.equal(dayton.outcome, "killed");
  assert.equal(dayton.severity, "critical");
  assert.equal(dayton.victimName, "Gregory Lawson");
  assert.equal(dayton.victimAgeBand, "60–69");
  assert.match(dayton.summary, /61/);
  assert.match(dayton.context, /F-350/);

  const reseda = byId.get("news-c43721e586b846bf");
  assert.equal(news.at(-205).id, reseda.id);
  assert.equal(reseda.reviewStatus, "published");
  assert.equal(reseda.verified, true);
  assert.equal(reseda.outcome, "killed");
  assert.equal(reseda.fatalities, 1);
  assert.equal(reseda.driverStatus, "fled");
  assert.equal(reseda.city, "Reseda");
  assert.equal(reseda.occurredOn, "2026-12-21");
  assert.equal(reseda.latitude, 34.18658);
  assert.equal(reseda.longitude, -118.54912);
  assert.equal(reseda.victimName, "Scott Solomon");
  assert.equal(reseda.victimAgeBand, "60–69");
  assert.match(reseda.summary, /5:15 p\.m\./);
  assert.match(reseda.summary, /BMW/);
  assert.match(reseda.context, /VICTORY BLVD & TAMPA AVE/);
  assert.match(reseda.context, /VICTORY BLVD & VANALDEN AVE/);
  assert.equal(reseda.sourceName, "KTLA");

  const parrish = byId.get("news-8e253778fad58b0a");
  assert.equal(news.at(-204).id, parrish.id);
  assert.equal(parrish.reviewStatus, "published");
  assert.equal(parrish.victimName, "Kevin Parrish");
  assert.equal(parrish.victimAgeBand, "50–59");
  assert.equal(parrish.driverStatus, "fled");
  assert.equal(parrish.city, "Toledo");
  assert.equal(parrish.occurredOn, "2026-12-21");
  assert.match(parrish.summary, /Laskey Road/);
  assert.equal(parrish.sourceName, "Toledo Blade");
  assert.equal(news.filter((row) => row.victimName === "Kevin Parrish").length, 1);

  const missoula = byId.get("news-1af481b9f9f0a8b8");
  assert.equal(news.at(-203).id, missoula.id);
  assert.equal(missoula.reviewStatus, "published");
  assert.equal(missoula.city, "Missoula");
  assert.equal(missoula.occurredOn, "2026-12-18");
  assert.equal(missoula.driverStatus, "fled");
  assert.match(missoula.summary, /Reserve Street/);
  assert.equal(missoula.sourceName, "NBC Montana");

  const virginiaBeach = byId.get("news-ce8a5a41130a0ff4");
  assert.equal(news.at(-202).id, virginiaBeach.id);
  assert.equal(virginiaBeach.reviewStatus, "published");
  assert.equal(virginiaBeach.city, "Virginia Beach");
  assert.equal(virginiaBeach.occurredOn, "2026-12-19");
  assert.equal(virginiaBeach.crashType, "hit-and-run");
  assert.match(virginiaBeach.summary, /Dam Neck Road/);
  assert.equal(virginiaBeach.sourceName, "WAVY");

  const bostic = byId.get("news-959322a984a788f3");
  assert.equal(news.at(-201).id, bostic.id);
  assert.equal(bostic.reviewStatus, "published");
  assert.equal(bostic.victimName, "Shirley Bostic");
  assert.equal(bostic.crashType, "right-hook");
  assert.equal(bostic.city, "Kinston");
  assert.equal(bostic.occurredOn, "2026-12-18");
  assert.match(bostic.summary, /Jeannette Mueller/);
  assert.equal(bostic.sourceName, "WITN");
  assert.equal(news.filter((row) => /Sterling Wooten/.test(`${row.title} ${row.summary}`)).length, 0);

  const tepoz = byId.get("news-60f60304d13bab82");
  assert.equal(news.at(-200).id, tepoz.id);
  assert.equal(tepoz.reviewStatus, "published");
  assert.equal(tepoz.victimName, "Oliver Tepoz");
  assert.equal(tepoz.victimAgeBand, "0–9");
  assert.equal(tepoz.city, "Eagle Mountain");
  assert.equal(tepoz.occurredOn, "2026-12-16");
  assert.equal(tepoz.severity, "moderate");
  assert.equal(tepoz.sourceName, "KSL");

  const vacaville = byId.get("news-68b61adf8c9d6929");
  assert.equal(news.at(-199).id, vacaville.id);
  assert.equal(vacaville.reviewStatus, "published");
  assert.equal(vacaville.city, "Vacaville");
  assert.equal(vacaville.occurredOn, "2026-12-14");
  assert.equal(vacaville.policeReportId, "2612140151");
  assert.match(vacaville.context, /law-firm/);
  assert.match(vacaville.summary, /California Drive and Raleigh Drive/);
  assert.equal(vacaville.sourceName, "Sacramento Injury Attorneys Blog");

  const westAdams = byId.get("news-14265b514b9bdc34");
  assert.equal(news.at(-198).id, westAdams.id);
  assert.equal(westAdams.reviewStatus, "pending");
  assert.equal(westAdams.verified, false);
  assert.equal(westAdams.outcome, "killed");
  assert.equal(westAdams.fatalities, 1);
  assert.equal(westAdams.city, "Los Angeles");
  assert.equal(westAdams.occurredOn, "2026-12-20");
  assert.match(westAdams.context, /^Pending because no moving motor vehicle was involved/);
  assert.match(westAdams.context, /parked vehicle/);

  const chicago = byId.get("news-7d7aaa387b362251");
  assert.equal(news.at(-197).id, chicago.id);
  assert.equal(chicago.reviewStatus, "pending");
  assert.equal(chicago.datePrecision, "published");
  assert.equal(chicago.occurredOn, "2026-12-21");
  assert.equal(chicago.city, "Chicago");
  assert.match(chicago.context, /^Pending because the only accounts are scanner headlines/);
  assert.match(chicago.context, /injury is not stated/);

  const hammond = byId.get("news-357196ddaa89864f");
  assert.equal(news.at(-196).id, hammond.id);
  assert.equal(hammond.reviewStatus, "pending");
  assert.equal(hammond.city, "Hammond");
  assert.equal(hammond.occurredOn, "2026-12-20");
  assert.match(hammond.context, /^Pending because the only accounts are scanner headlines/);

  const sf16 = byId.get("news-41b41b750c434cd7");
  assert.equal(news.at(-195).id, sf16.id);
  assert.equal(sf16.reviewStatus, "pending");
  assert.equal(sf16.city, "San Francisco");
  assert.match(sf16.title, /16th Street/);
  assert.match(sf16.context, /^Pending because the only accounts are scanner headlines/);

  const sf19 = byId.get("news-43f0e5decb12534e");
  assert.equal(news.at(-194).id, sf19.id);
  assert.equal(sf19.reviewStatus, "pending");
  assert.equal(sf19.city, "San Francisco");
  assert.match(sf19.title, /19th Street/);
  assert.match(sf19.context, /injury is not stated/);
  assert.equal(news.filter((row) => row.city === "San Francisco" && row.occurredOn === "2026-12-20").length, 2);

  const longBeach = byId.get("news-50bd93e97263bd03");
  assert.equal(news.at(-193).id, longBeach.id);
  assert.equal(longBeach.reviewStatus, "pending");
  assert.equal(longBeach.city, "Long Beach");
  assert.match(longBeach.context, /^Pending because the only accounts are scanner headlines/);

  const vero = byId.get("news-eaea0a1c67f19296");
  assert.equal(news.at(-192).id, vero.id);
  assert.equal(vero.reviewStatus, "pending");
  assert.equal(vero.city, "Vero Beach");
  assert.equal(vero.latitude, null);
  assert.match(vero.context, /^Pending because the only accounts are scanner headlines/);

  const torrance = byId.get("news-2ab30ed574051ed1");
  assert.equal(news.at(-191).id, torrance.id);
  assert.equal(torrance.reviewStatus, "pending");
  assert.equal(torrance.city, "Torrance");
  assert.equal(torrance.occurredOn, "2026-12-21");
  assert.match(torrance.context, /^Pending because the only accounts are scanner headlines/);

  const panama = byId.get("news-ae94974152fc1ef0");
  assert.equal(news.at(-190).id, panama.id);
  assert.equal(panama.reviewStatus, "pending");
  assert.equal(panama.city, "Panama City");
  assert.equal(panama.occurredOn, "2026-12-21");
  assert.match(panama.context, /^Pending because the only accounts are scanner headlines/);
  assert.match(panama.context, /vehicle involvement is not stated/);

  const sacramento = byId.get("news-b32cae5be1d0585d");
  assert.equal(news.at(-189).id, sacramento.id);
  assert.equal(sacramento.reviewStatus, "pending");
  assert.equal(sacramento.city, "Sacramento");
  assert.equal(sacramento.occurredOn, "2026-12-21");
  assert.match(sacramento.context, /^Pending because the only accounts are scanner headlines/);
  assert.match(sacramento.context, /vehicle involvement is uncertain/);

  const filed22 = [reseda, parrish, missoula, virginiaBeach, bostic, tepoz, vacaville];
  const pending22 = [westAdams, chicago, hammond, sf16, sf19, longBeach, vero, torrance, panama, sacramento];
  assert.equal(filed22.filter((row) => row.reviewStatus === "published").length, 7);
  assert.equal(filed22.filter((row) => row.outcome === "killed").length, 1);
  assert.equal(pending22.filter((row) => row.reviewStatus === "pending").length, 10);
  assert.ok(filed22.every((row) => row.verified === true && row.ingestSource === "news"));
  assert.ok(filed22.every((row) => row.datePrecision === "day" && row.locationPrecision === "town"));
  assert.equal(news.filter((row) => row.reviewStatus === "published").length, 348);
  assert.equal(news.filter((row) => row.reviewStatus === "pending").length, 222);
  assert.equal(news.length, 570);
  assert.equal(news.filter((row) => /Landing Circle|Ashburn/.test(`${row.title} ${row.summary}`)).length, 0);
  assert.equal(news.filter((row) => /Feasterville|Minneapolis/.test(`${row.title} ${row.summary} ${row.city}`)).length, 0);
  const ids22 = new Set(news.map((row) => row.id));
  assert.equal(ids22.size, news.length);
  const prepared22 = prepareImports(root);
  for (const row of [...filed22, dayton, ...pending22]) {
    assert.ok(
      prepared22.news.some((item) => item.id === row.id),
      row.id,
    );
  }
});

test("Dec 23 2026 desk sweep publishes nine crashes, updates fatal follow-ups, and queues scanner headlines", () => {
  const news = JSON.parse(readFileSync(join(root, "data/crash-imports/news.json"), "utf8"));
  const byId = new Map(news.map((row) => [row.id, row]));

  const dayton = byId.get("news-6ed5eae3f534beec");
  assert.equal(dayton.reviewStatus, "published");
  assert.equal(dayton.outcome, "killed");
  assert.equal(dayton.fatalities, 1);
  assert.equal(dayton.injured, 0);
  assert.equal(dayton.victimName, "Gregory Lawson");
  assert.match(dayton.summary, /Miami Valley Hospital/);

  const henderson = byId.get("news-93c7c308fb43ea7e");
  assert.equal(henderson.reviewStatus, "published");
  assert.equal(henderson.outcome, "killed");
  assert.equal(henderson.victimName, "Justin Adamson");
  assert.equal(henderson.vehicleType, "pickup");
  assert.match(henderson.context, /Ford F-150/);

  const reseda = byId.get("news-c43721e586b846bf");
  assert.equal(reseda.outcome, "killed");
  assert.equal(reseda.victimName, "Scott Solomon");
  assert.equal(reseda.victimAgeBand, "60–69");
  assert.match(reseda.summary, /Vanalden/);
  assert.match(reseda.context, /Toyota Corolla Cross/);

  const philadelphia = byId.get("news-bab7304bfcce02a5");
  assert.equal(philadelphia.victimName, "Matthew Smith");
  assert.equal(philadelphia.outcome, "killed");

  const newOrleans = byId.get("news-a5f64e641ce90c39");
  assert.equal(news.at(-188).id, newOrleans.id);
  assert.equal(newOrleans.reviewStatus, "published");
  assert.equal(newOrleans.outcome, "killed");
  assert.equal(newOrleans.city, "New Orleans");
  assert.equal(newOrleans.occurredOn, "2026-12-23");
  assert.match(newOrleans.summary, /Lane Avenue/);
  assert.equal(newOrleans.sourceName, "WDSU");

  const phoenix = byId.get("news-4e81fca3d6550b4c");
  assert.equal(news.at(-187).id, phoenix.id);
  assert.equal(phoenix.reviewStatus, "published");
  assert.equal(phoenix.outcome, "killed");
  assert.equal(phoenix.city, "Phoenix");
  assert.equal(phoenix.occurredOn, "2026-12-23");
  assert.match(phoenix.summary, /semi-truck/);
  assert.match(phoenix.context, /Troy Rosales/);
  assert.equal(phoenix.sourceName, "AZFamily");

  const batonRouge = byId.get("news-12de7dc93f4d4796");
  assert.equal(news.at(-186).id, batonRouge.id);
  assert.equal(batonRouge.reviewStatus, "published");
  assert.equal(batonRouge.outcome, "killed");
  assert.equal(batonRouge.helmet, "no");
  assert.equal(batonRouge.city, "Baton Rouge");
  assert.equal(batonRouge.occurredOn, "2026-12-21");
  assert.equal(batonRouge.sourceName, "Louisiana State Police");

  const ocala = byId.get("news-656661349bd95300");
  assert.equal(news.at(-185).id, ocala.id);
  assert.equal(ocala.reviewStatus, "published");
  assert.equal(ocala.outcome, "killed");
  assert.equal(ocala.victimAgeBand, "10–19");
  assert.equal(ocala.city, "Ocala");
  assert.equal(ocala.occurredOn, "2026-12-22");
  assert.equal(ocala.sourceName, "WCJB");

  const wade = byId.get("news-5ae4e4326d5ca561");
  assert.equal(news.at(-184).id, wade.id);
  assert.equal(wade.reviewStatus, "published");
  assert.equal(wade.victimName, "Gary Wade");
  assert.equal(wade.severity, "critical");
  assert.equal(wade.policeReportId, "4A261480");
  assert.equal(wade.city, "Grand Junction");
  assert.equal(wade.occurredOn, "2026-12-21");

  const inwood = byId.get("news-807e232d75276b62");
  assert.equal(news.at(-183).id, inwood.id);
  assert.equal(inwood.reviewStatus, "published");
  assert.equal(inwood.driverStatus, "charged");
  assert.equal(inwood.city, "Inwood");
  assert.equal(inwood.occurredOn, "2026-09-18");
  assert.match(inwood.summary, /Mayosky/);

  const bakersfield = byId.get("news-a246c718a42b538d");
  assert.equal(news.at(-182).id, bakersfield.id);
  assert.equal(bakersfield.reviewStatus, "published");
  assert.equal(bakersfield.severity, "moderate");
  assert.equal(bakersfield.city, "Bakersfield");
  assert.equal(bakersfield.occurredOn, "2026-12-15");
  assert.equal(bakersfield.sourceName, "KGET");

  const northHighlands = byId.get("news-0e33029eec44c4bd");
  assert.equal(news.at(-181).id, northHighlands.id);
  assert.equal(northHighlands.reviewStatus, "published");
  assert.equal(northHighlands.city, "North Highlands");
  assert.equal(northHighlands.occurredOn, "2026-12-18");
  assert.match(northHighlands.context, /law-firm/);

  const sanJose = byId.get("news-319963d8efdaebc3");
  assert.equal(news.at(-180).id, sanJose.id);
  assert.equal(sanJose.reviewStatus, "published");
  assert.equal(sanJose.city, "San Jose");
  assert.equal(sanJose.occurredOn, "2026-12-19");
  assert.match(sanJose.summary, /I-680|Interstate 680/);

  const sf = byId.get("news-afc90927ee82efd6");
  assert.equal(news.at(-179).id, sf.id);
  assert.equal(sf.reviewStatus, "pending");
  assert.equal(sf.city, "San Francisco");
  assert.match(sf.context, /^Pending because the only accounts are scanner headlines/);

  const cincinnati = byId.get("news-b6e8ea4644caa1b3");
  assert.equal(news.at(-178).id, cincinnati.id);
  assert.equal(cincinnati.reviewStatus, "pending");
  assert.equal(cincinnati.city, "Cincinnati");
  assert.match(cincinnati.context, /injury is not stated/);

  const oceanside = byId.get("news-9a8bee39d86dc00b");
  assert.equal(news.at(-177).id, oceanside.id);
  assert.equal(oceanside.reviewStatus, "pending");
  assert.match(oceanside.context, /^Pending because no motor vehicle and no injury are stated/);

  const centreville = byId.get("news-d314cdc71f16b77d");
  assert.equal(news.at(-176).id, centreville.id);
  assert.equal(centreville.reviewStatus, "pending");
  assert.match(centreville.context, /bicycle versus pedestrian is not resolved/);

  const portChester = byId.get("news-cb24895e2c5a7c41");
  assert.equal(news.at(-175).id, portChester.id);
  assert.equal(portChester.reviewStatus, "pending");
  assert.equal(portChester.occurredOn, "2026-12-21");

  const swift = byId.get("news-91de751e80453da3");
  assert.equal(news.at(-174).id, swift.id);
  assert.equal(swift.reviewStatus, "pending");
  assert.equal(swift.city, "Sarasota");

  const thomas = byId.get("news-d06c86cff4573072");
  assert.equal(news.at(-173).id, thomas.id);
  assert.equal(thomas.reviewStatus, "pending");
  assert.equal(thomas.city, "Phoenix");

  const deerValley = byId.get("news-7e837163e0b23122");
  assert.equal(news.at(-172).id, deerValley.id);
  assert.equal(deerValley.reviewStatus, "pending");
  assert.equal(deerValley.crashType, "hit-and-run");

  const arlingtonMa = byId.get("news-ec9f8801f9f6d02b");
  assert.equal(news.at(-171).id, arlingtonMa.id);
  assert.equal(arlingtonMa.reviewStatus, "pending");
  assert.equal(arlingtonMa.city, "Arlington");
  assert.equal(arlingtonMa.stateCode, "MA");
  assert.match(arlingtonMa.context, /^Pending because the injury is not stated/);

  const filed23 = [newOrleans, phoenix, batonRouge, ocala, wade, inwood, bakersfield, northHighlands, sanJose];
  const pending23 = [sf, cincinnati, oceanside, centreville, portChester, swift, thomas, deerValley, arlingtonMa];
  assert.equal(filed23.filter((row) => row.reviewStatus === "published").length, 9);
  assert.equal(filed23.filter((row) => row.outcome === "killed").length, 4);
  assert.equal(pending23.filter((row) => row.reviewStatus === "pending").length, 9);
  assert.ok(filed23.every((row) => row.verified === true && row.ingestSource === "news"));
  assert.equal(news.filter((row) => /Troy Rosales/.test(`${row.title} ${row.summary}`) && row.occurredOn.startsWith("2026-12")).length, 0);
  assert.equal(news.filter((row) => /Fontana|Cherry Avenue|Debbie Lane/.test(`${row.title} ${row.summary} ${row.city}`)).length, 0);
  assert.equal(news.filter((row) => row.reviewStatus === "published").length, 348);
  assert.equal(news.filter((row) => row.reviewStatus === "pending").length, 222);
  assert.equal(news.length, 570);
  const ids23 = new Set(news.map((row) => row.id));
  assert.equal(ids23.size, news.length);
  const prepared23 = prepareImports(root);
  for (const row of [...filed23, dayton, henderson, reseda, philadelphia, ...pending23]) {
    assert.ok(
      prepared23.news.some((item) => item.id === row.id),
      row.id,
    );
  }
});

test("Dec 24 2026 desk sweep publishes five deaths, updates Phoenix, and queues incomplete reports", () => {
  const news = JSON.parse(readFileSync(join(root, "data/crash-imports/news.json"), "utf8"));
  const byId = new Map(news.map((row) => [row.id, row]));

  const phoenix = byId.get("news-4e81fca3d6550b4c");
  assert.equal(phoenix.reviewStatus, "published");
  assert.equal(phoenix.outcome, "killed");
  assert.match(phoenix.title, /Woman on a bicycle/);
  assert.match(phoenix.summary, /unnamed woman/);
  assert.match(phoenix.summary, /tanker truck/);
  assert.match(phoenix.context, /corrected to a woman/);

  const coachella = byId.get("news-a0ca0ce484f9baf2");
  assert.equal(news.at(-170).id, coachella.id);
  assert.equal(coachella.reviewStatus, "published");
  assert.equal(coachella.verified, true);
  assert.equal(coachella.outcome, "killed");
  assert.equal(coachella.city, "Coachella");
  assert.equal(coachella.occurredOn, "2026-12-23");
  assert.equal(coachella.policeReportId, "Y263570027");
  assert.equal(coachella.driverStatus, "at_scene");
  assert.match(coachella.summary, /Lucky Way/);

  const clearwater = byId.get("news-2e6dcd8368162a74");
  assert.equal(news.at(-169).id, clearwater.id);
  assert.equal(clearwater.reviewStatus, "published");
  assert.equal(clearwater.outcome, "killed");
  assert.equal(clearwater.city, "Clearwater");
  assert.equal(clearwater.occurredOn, "2026-12-23");
  assert.match(clearwater.summary, /Sands Drive/);

  const tallahassee = byId.get("news-a50cccac26d5a931");
  assert.equal(news.at(-168).id, tallahassee.id);
  assert.equal(tallahassee.reviewStatus, "published");
  assert.equal(tallahassee.outcome, "killed");
  assert.equal(tallahassee.helmet, "no");
  assert.equal(tallahassee.victimAgeBand, "50–59");
  assert.equal(tallahassee.city, "Tallahassee");
  assert.equal(tallahassee.occurredOn, "2026-12-23");
  assert.match(tallahassee.summary, /Smith Creek Road/);

  const daleMabry = byId.get("news-6a48874c0d7bd174");
  assert.equal(news.at(-167).id, daleMabry.id);
  assert.equal(daleMabry.reviewStatus, "published");
  assert.equal(daleMabry.outcome, "killed");
  assert.equal(daleMabry.victimAgeBand, "80–89");
  assert.equal(daleMabry.city, "Tampa");
  assert.equal(daleMabry.occurredOn, "2026-12-22");
  assert.match(daleMabry.context, /news-7ebbcc783fe302a8/);

  const mills = byId.get("news-43d21b8bc4cc08c8");
  assert.equal(news.at(-166).id, mills.id);
  assert.equal(mills.reviewStatus, "published");
  assert.equal(mills.outcome, "killed");
  assert.equal(mills.driverStatus, "charged");
  assert.equal(mills.city, "Mills");
  assert.equal(mills.occurredOn, "2026-12-20");
  assert.match(mills.summary, /Poison Spider Road/);
  assert.doesNotMatch(mills.summary, /\bICE\b|illegally|immigration/i);

  const suman = byId.get("news-09b7b6a969951080");
  assert.equal(news.at(-165).id, suman.id);
  assert.equal(suman.reviewStatus, "published");
  assert.equal(suman.verified, true);
  assert.equal(suman.victimName, "Suman Shrestha");
  assert.equal(suman.occurredOn, "2026-12-11");
  assert.equal(suman.city, "Union Township");
  assert.match(suman.summary, /East Broadway Road/);

  const beck = byId.get("news-ee4cfa70525e460c");
  assert.equal(news.at(-164).id, beck.id);
  assert.equal(beck.reviewStatus, "pending");
  assert.equal(beck.city, "Panama City");
  assert.match(beck.context, /^Pending because the only accounts are scanner headlines/);

  const stockton = byId.get("news-6bc6a0218162485c");
  assert.equal(news.at(-163).id, stockton.id);
  assert.equal(stockton.reviewStatus, "pending");
  assert.equal(stockton.city, "Stockton");
  assert.equal(stockton.crashType, "hit-and-run");
  assert.match(stockton.context, /news-66ad52f4de8ecc6e/);

  const powell = byId.get("news-c0bb6777ab039381");
  assert.equal(news.at(-162).id, powell.id);
  assert.equal(powell.reviewStatus, "pending");
  assert.equal(powell.city, "Portland");
  assert.match(powell.summary, /Southeast Powell/);

  const philly = byId.get("news-51c5e6a725e8155d");
  assert.equal(news.at(-161).id, philly.id);
  assert.equal(philly.reviewStatus, "pending");
  assert.equal(philly.city, "Philadelphia");
  assert.match(philly.context, /Matthew Smith/);

  const la = byId.get("news-8acae69187ddb18b");
  assert.equal(news.at(-160).id, la.id);
  assert.equal(la.reviewStatus, "pending");
  assert.equal(la.city, "Los Angeles");
  assert.match(la.context, /Victory Boulevard/);

  const filed24 = [coachella, clearwater, tallahassee, daleMabry, mills];
  const pending24 = [suman, beck, stockton, powell, philly, la];
  assert.equal(filed24.filter((row) => row.reviewStatus === "published").length, 5);
  assert.equal(filed24.filter((row) => row.outcome === "killed").length, 5);
  assert.equal(pending24.filter((row) => row.reviewStatus === "pending").length, 5);
  assert.ok(filed24.every((row) => row.verified === true && row.ingestSource === "news"));
  assert.equal(news.filter((row) => /Smith County|District Heights|Grand Central Parkway/.test(`${row.title} ${row.summary} ${row.city}`)).length, 0);
  assert.equal(news.filter((row) => row.reviewStatus === "published").length, 348);
  assert.equal(news.filter((row) => row.reviewStatus === "pending").length, 222);
  assert.equal(news.length, 570);
  const ids24 = new Set(news.map((row) => row.id));
  assert.equal(ids24.size, news.length);
  const prepared24 = prepareImports(root);
  for (const row of [...filed24, phoenix, ...pending24]) {
    assert.ok(
      prepared24.news.some((item) => item.id === row.id),
      row.id,
    );
  }
});

test("Dec 25 2026 desk sweep publishes four injuries, names Scott Solomon, and queues incomplete reports", () => {
  const news = JSON.parse(readFileSync(join(root, "data/crash-imports/news.json"), "utf8"));
  const byId = new Map(news.map((row) => [row.id, row]));

  const reseda = byId.get("news-c43721e586b846bf");
  assert.equal(reseda.reviewStatus, "published");
  assert.equal(reseda.verified, true);
  assert.equal(reseda.outcome, "killed");
  assert.equal(reseda.victimName, "Scott Solomon");
  assert.equal(reseda.victimAgeBand, "60–69");
  assert.equal(reseda.city, "Reseda");
  assert.equal(reseda.occurredOn, "2026-12-21");
  assert.match(reseda.summary, /Scott Solomon, 63/);
  assert.match(reseda.context, /corrected from the earlier 50–59/);
  assert.match(reseda.context, /city remains Reseda/);

  const brunswick = byId.get("news-4e1a8c615ee73bb5");
  assert.equal(news.at(-159).id, brunswick.id);
  assert.equal(brunswick.reviewStatus, "published");
  assert.equal(brunswick.verified, true);
  assert.equal(brunswick.victimName, "Desiree Swisher");
  assert.equal(brunswick.victimAgeBand, "40–49");
  assert.equal(brunswick.city, "Brunswick");
  assert.equal(brunswick.occurredOn, "2026-12-23");
  assert.equal(brunswick.outcome, "serious_injury");
  assert.match(brunswick.summary, /Pleasant Street/);

  const upland = byId.get("news-3569cdd12061265d");
  assert.equal(news.at(-158).id, upland.id);
  assert.equal(upland.reviewStatus, "published");
  assert.equal(upland.city, "Upland");
  assert.equal(upland.occurredOn, "2026-12-23");
  assert.equal(upland.outcome, "serious_injury");
  assert.match(upland.summary, /East 25th Street/);
  assert.match(upland.context, /law-firm account/);

  const newnan = byId.get("news-7f2fd663bcf992f1");
  assert.equal(news.at(-157).id, newnan.id);
  assert.equal(newnan.reviewStatus, "published");
  assert.equal(newnan.city, "Newnan");
  assert.equal(newnan.occurredOn, "2026-12-24");
  assert.equal(newnan.outcome, "serious_injury");
  assert.match(newnan.summary, /Bullsboro Drive/);
  assert.match(newnan.context, /Stanley McCheyne/);

  const otay = byId.get("news-5e20e9363a651ca7");
  assert.equal(news.at(-156).id, otay.id);
  assert.equal(otay.reviewStatus, "published");
  assert.equal(otay.city, "San Diego");
  assert.equal(otay.occurredOn, "2026-12-22");
  assert.equal(otay.victimAgeBand, "60–69");
  assert.equal(otay.crashType, "left-cross");
  assert.match(otay.summary, /electric tricycle/);
  assert.match(otay.context, /other pedalcyclists/);

  const baltimore = byId.get("news-8582fb46ea2c5277");
  assert.equal(news.at(-155).id, baltimore.id);
  assert.equal(baltimore.reviewStatus, "pending");
  assert.equal(baltimore.verified, false);
  assert.equal(baltimore.city, "Baltimore");
  assert.equal(baltimore.occurredOn, "2026-12-24");
  assert.match(baltimore.context, /^Pending because the injury is not stated/);

  const fruitville = byId.get("news-6b8c4e1de45deb7d");
  assert.equal(news.at(-154).id, fruitville.id);
  assert.equal(fruitville.reviewStatus, "pending");
  assert.equal(fruitville.city, "Sarasota");
  assert.equal(fruitville.occurredOn, "2026-12-24");
  assert.match(fruitville.context, /^Pending because the only accounts are scanner headlines/);
  assert.match(fruitville.context, /Dec. 22 pending Swift Road/);

  const jerseyCity = byId.get("news-8aa570121349ab1b");
  assert.equal(news.at(-153).id, jerseyCity.id);
  assert.equal(jerseyCity.reviewStatus, "pending");
  assert.equal(jerseyCity.city, "Jersey City");
  assert.equal(jerseyCity.occurredOn, "2026-12-23");
  assert.match(jerseyCity.summary, /Liberty Science Center/);
  assert.match(jerseyCity.context, /news-d88ad630eab663ad/);

  const middletown = byId.get("news-6efdeed58be88438");
  assert.equal(news.at(-152).id, middletown.id);
  assert.equal(middletown.reviewStatus, "pending");
  assert.equal(middletown.city, "Middletown");
  assert.equal(middletown.occurredOn, "2026-12-23");
  assert.match(middletown.context, /^Pending because the only accounts are scanner headlines/);

  const laMesa = byId.get("news-50eaffefd9a33595");
  assert.equal(news.at(-151).id, laMesa.id);
  assert.equal(laMesa.reviewStatus, "pending");
  assert.equal(laMesa.city, "La Mesa");
  assert.equal(laMesa.latitude, null);
  assert.match(laMesa.context, /street is not named/);
  assert.match(laMesa.context, /Caleb Carvalho/);

  const filed25 = [brunswick, upland, newnan, otay];
  const pending25 = [baltimore, fruitville, jerseyCity, middletown, laMesa];
  assert.equal(filed25.filter((row) => row.reviewStatus === "published").length, 4);
  assert.equal(filed25.filter((row) => row.outcome === "serious_injury").length, 4);
  assert.equal(pending25.filter((row) => row.reviewStatus === "pending").length, 5);
  assert.ok(filed25.every((row) => row.verified === true && row.ingestSource === "news"));
  assert.equal(news.filter((row) => /Stanley McCheyne|Caleb Carvalho|District Heights|Grove and Polk/.test(`${row.title} ${row.summary}`)).length, 0);
  assert.equal(news.filter((row) => row.victimName === "Scott Solomon").length, 1);
  assert.equal(news.filter((row) => row.reviewStatus === "published").length, 348);
  assert.equal(news.filter((row) => row.reviewStatus === "pending").length, 222);
  assert.equal(news.length, 570);
  const ids25 = new Set(news.map((row) => row.id));
  assert.equal(ids25.size, news.length);
  const prepared25 = prepareImports(root);
  for (const row of [...filed25, reseda, ...pending25]) {
    assert.ok(
      prepared25.news.some((item) => item.id === row.id),
      row.id,
    );
  }
});

test("Dec 26 2026 desk sweep publishes two deaths and queues incomplete reports", () => {
  const news = JSON.parse(readFileSync(join(root, "data/crash-imports/news.json"), "utf8"));
  const byId = new Map(news.map((row) => [row.id, row]));

  const casas = byId.get("news-13935ed5a45c6fce");
  assert.equal(news.at(-150).id, casas.id);
  assert.equal(casas.reviewStatus, "published");
  assert.equal(casas.verified, true);
  assert.equal(casas.outcome, "killed");
  assert.equal(casas.city, "Casas Adobes");
  assert.equal(casas.occurredOn, "2026-12-24");
  assert.equal(casas.victimName, null);
  assert.equal(casas.victimAgeBand, "10–19");
  assert.equal(casas.crashType, "left-cross");
  assert.match(casas.summary, /North Devotion Drive/);
  assert.match(casas.context, /Casas Adobes census-designated place/);

  const vegaBaja = byId.get("news-fb110c735b02c425");
  assert.equal(news.at(-149).id, vegaBaja.id);
  assert.equal(vegaBaja.reviewStatus, "published");
  assert.equal(vegaBaja.verified, true);
  assert.equal(vegaBaja.outcome, "killed");
  assert.equal(vegaBaja.city, "Vega Baja");
  assert.equal(vegaBaja.stateCode, "PR");
  assert.equal(vegaBaja.occurredOn, "2026-12-25");
  assert.equal(vegaBaja.victimName, null);
  assert.match(vegaBaja.summary, /PR-687/);

  const fallbrook = byId.get("news-a0f2a38f814d8e20");
  assert.equal(news.at(-148).id, fallbrook.id);
  assert.equal(fallbrook.reviewStatus, "pending");
  assert.equal(fallbrook.city, "Fallbrook");
  assert.equal(fallbrook.occurredOn, "2026-12-25");
  assert.match(fallbrook.context, /^Pending because motor-vehicle involvement is hedged/);

  const unionCity = byId.get("news-1a659d921cd34406");
  assert.equal(news.at(-147).id, unionCity.id);
  assert.equal(unionCity.reviewStatus, "pending");
  assert.equal(unionCity.city, "Union City");
  assert.match(unionCity.context, /Scanner only; injury not stated/);
  assert.match(unionCity.context, /news-0f5d98e06fa0fcba/);

  const taft = byId.get("news-0a927d70998a0bda");
  assert.equal(news.at(-146).id, taft.id);
  assert.equal(taft.reviewStatus, "published");
  assert.equal(taft.verified, true);
  assert.equal(taft.city, "Taft");
  assert.equal(taft.policeReportId, "2612250005");
  assert.match(taft.summary, /Toyota Corolla/);
  assert.match(taft.context, /Promoted from pending row news-0a927d70998a0bda/);

  const columbus = byId.get("news-4a0c245fd9c0428b");
  assert.equal(news.at(-145).id, columbus.id);
  assert.equal(columbus.reviewStatus, "pending");
  assert.equal(columbus.city, "Columbus");
  assert.match(columbus.summary, /Meijer/);
  assert.match(columbus.context, /Scanner only; injury not stated/);

  const torranceCostco = byId.get("news-caeb27e240212e83");
  assert.equal(news.at(-144).id, torranceCostco.id);
  assert.equal(torranceCostco.reviewStatus, "pending");
  assert.equal(torranceCostco.city, "Torrance");
  assert.equal(torranceCostco.occurredOn, "2026-12-24");
  assert.match(torranceCostco.context, /news-2ab30ed574051ed1/);

  const pine = byId.get("news-90b6d1a1121b0c36");
  assert.equal(news.at(-143).id, pine.id);
  assert.equal(pine.reviewStatus, "pending");
  assert.equal(pine.city, "Pine");
  assert.match(pine.context, /^Pending because no motor vehicle is stated/);

  const farmington = byId.get("news-45a2bccc87bcd6d9");
  assert.equal(news.at(-142).id, farmington.id);
  assert.equal(farmington.reviewStatus, "pending");
  assert.equal(farmington.city, "Farmington");
  assert.match(farmington.context, /unofficial scanner transcript/);

  const carrboro = byId.get("news-f7404b8bda17cd54");
  assert.equal(news.at(-141).id, carrboro.id);
  assert.equal(carrboro.reviewStatus, "pending");
  assert.equal(carrboro.city, "Carrboro");

  const alamitos = byId.get("news-9ab1bd4745101bc3");
  assert.equal(news.at(-140).id, alamitos.id);
  assert.equal(alamitos.reviewStatus, "pending");
  assert.equal(alamitos.city, "Los Alamitos");
  assert.match(alamitos.context, /Scanner only; injury not stated/);

  const oceansideCameo = byId.get("news-d21448a96b6115eb");
  assert.equal(news.at(-139).id, oceansideCameo.id);
  assert.equal(oceansideCameo.reviewStatus, "pending");
  assert.equal(oceansideCameo.city, "Oceanside");
  assert.match(oceansideCameo.context, /news-9a8bee39d86dc00b/);

  const figueroa = byId.get("news-4edcda5d9c829a29");
  assert.equal(news.at(-138).id, figueroa.id);
  assert.equal(figueroa.reviewStatus, "pending");
  assert.equal(figueroa.city, "Los Angeles");
  assert.match(figueroa.summary, /59th Place/);

  const carmelina = byId.get("news-c4abe0aaac75099f");
  assert.equal(news.at(-137).id, carmelina.id);
  assert.equal(carmelina.reviewStatus, "pending");
  assert.equal(carmelina.city, "Los Angeles");
  assert.match(carmelina.summary, /Carmelina/);

  const baltimore = byId.get("news-8582fb46ea2c5277");
  assert.equal(baltimore.reviewStatus, "pending");
  assert.match(baltimore.context, /^Pending because the injury is not stated/);

  const filed26 = [casas, vegaBaja];
  const pending26 = [
    fallbrook,
    unionCity,
    taft,
    columbus,
    torranceCostco,
    pine,
    farmington,
    carrboro,
    alamitos,
    oceansideCameo,
    figueroa,
    carmelina,
  ];
  assert.equal(filed26.filter((row) => row.reviewStatus === "published").length, 2);
  assert.equal(filed26.filter((row) => row.outcome === "killed").length, 2);
  assert.equal(pending26.filter((row) => row.reviewStatus === "pending").length, 11);
  assert.ok(filed26.every((row) => row.verified === true && row.ingestSource === "news"));
  assert.equal(news.filter((row) => /Stanley McCheyne|Bee Ridge Road/.test(`${row.title} ${row.summary}`)).length, 0);
  assert.equal(news.filter((row) => row.city === "Stuart" && row.occurredOn === "2026-12-24").length, 0);
  assert.equal(news.filter((row) => row.reviewStatus === "published").length, 348);
  assert.equal(news.filter((row) => row.reviewStatus === "pending").length, 222);
  assert.equal(news.length, 570);
  const ids26 = new Set(news.map((row) => row.id));
  assert.equal(ids26.size, news.length);
  const prepared26 = prepareImports(root);
  for (const row of [...filed26, ...pending26, baltimore]) {
    assert.ok(
      prepared26.news.some((item) => item.id === row.id),
      row.id,
    );
  }
});

test("Dec 27 2026 desk sweep publishes Santa Maria and Allentown and queues incomplete reports", () => {
  const news = JSON.parse(readFileSync(join(root, "data/crash-imports/news.json"), "utf8"));
  const byId = new Map(news.map((row) => [row.id, row]));

  const santaMaria = byId.get("news-234f221a9d8e85d6");
  assert.equal(news.at(-136).id, santaMaria.id);
  assert.equal(santaMaria.reviewStatus, "published");
  assert.equal(santaMaria.verified, true);
  assert.equal(santaMaria.outcome, "serious_injury");
  assert.equal(santaMaria.city, "Santa Maria");
  assert.equal(santaMaria.occurredOn, "2026-12-26");
  assert.equal(santaMaria.victimName, null);
  assert.equal(santaMaria.victimAgeBand, "20–29");
  assert.match(santaMaria.summary, /South Smith Street/);

  const reid = byId.get("news-7e3f6096b3fac68d");
  assert.equal(news.at(-135).id, reid.id);
  assert.equal(reid.reviewStatus, "published");
  assert.equal(reid.verified, true);
  assert.equal(reid.outcome, "killed");
  assert.equal(reid.city, "Allentown");
  assert.equal(reid.occurredOn, "2026-12-22");
  assert.equal(reid.victimName, "Devon K. Reid");
  assert.match(reid.summary, /American Parkway/);

  const lusby = byId.get("news-d1a7eea2c225bd2f");
  assert.equal(news.at(-134).id, lusby.id);
  assert.equal(lusby.reviewStatus, "pending");
  assert.equal(lusby.city, "Lusby");
  assert.match(lusby.context, /^Pending because no motor vehicle is stated/);

  const cahuenga = byId.get("news-0ced18924c7b112a");
  assert.equal(news.at(-133).id, cahuenga.id);
  assert.equal(cahuenga.reviewStatus, "pending");
  assert.match(cahuenga.summary, /Cahuenga/);

  const colgate = byId.get("news-3de3d1ebcaae41d9");
  assert.equal(news.at(-132).id, colgate.id);
  assert.equal(colgate.reviewStatus, "pending");
  assert.equal(colgate.latitude, null);
  assert.match(colgate.context, /not treated as the same incident/);

  const stocktonMiner = byId.get("news-de9ccc37e36d7256");
  assert.equal(news.at(-131).id, stocktonMiner.id);
  assert.equal(stocktonMiner.reviewStatus, "pending");
  assert.match(stocktonMiner.context, /Scanner only; injury not stated/);

  const pico = byId.get("news-25bdb5825dd5e3b3");
  assert.equal(news.at(-130).id, pico.id);
  assert.equal(pico.reviewStatus, "pending");
  assert.match(pico.context, /no motor vehicle is stated/);

  const woodbine = byId.get("news-e3162e12eabcd255");
  assert.equal(news.at(-129).id, woodbine.id);
  assert.equal(woodbine.reviewStatus, "pending");
  assert.equal(woodbine.occurredOn, "2026-12-25");

  const northEast = byId.get("news-aea93f17b7893904");
  assert.equal(news.at(-128).id, northEast.id);
  assert.equal(northEast.reviewStatus, "pending");
  assert.match(northEast.summary, /2328 Pulaski Highway/);

  const columbia = byId.get("news-733f408e3791d4f2");
  assert.equal(news.at(-127).id, columbia.id);
  assert.equal(columbia.reviewStatus, "pending");
  assert.match(columbia.context, /no motor vehicle is stated/);

  const albany = byId.get("news-ff8fd588b81a52d5");
  assert.equal(news.at(-126).id, albany.id);
  assert.equal(albany.reviewStatus, "pending");
  assert.equal(albany.city, "Albany");

  const hamilton = byId.get("news-9f2f9de7339ad92d");
  assert.equal(news.at(-125).id, hamilton.id);
  assert.equal(hamilton.reviewStatus, "pending");

  const unionTwp = byId.get("news-dcd26380ea904859");
  assert.equal(news.at(-124).id, unionTwp.id);
  assert.equal(unionTwp.reviewStatus, "pending");
  assert.equal(unionTwp.city, "Union Township");

  const bend = byId.get("news-ca7c85e0461d0d81");
  assert.equal(news.at(-123).id, bend.id);
  assert.equal(bend.reviewStatus, "pending");
  assert.equal(bend.occurredOn, "2026-12-26");

  const gainesville = byId.get("news-ab53f0404e755390");
  assert.equal(news.at(-122).id, gainesville.id);
  assert.equal(gainesville.reviewStatus, "pending");

  const conyers = byId.get("news-d4c5eb4181084623");
  assert.equal(news.at(-121).id, conyers.id);
  assert.equal(conyers.reviewStatus, "pending");

  const pottstown = byId.get("news-eccaaf8049442efe");
  assert.equal(news.at(-120).id, pottstown.id);
  assert.equal(pottstown.reviewStatus, "pending");

  const stPete = byId.get("news-ccc8b4c7eede0262");
  assert.equal(news.at(-119).id, stPete.id);
  assert.equal(stPete.reviewStatus, "pending");
  assert.equal(stPete.occurredOn, "2026-12-24");

  const filed27 = [santaMaria, reid];
  const pending27 = [
    lusby,
    cahuenga,
    colgate,
    stocktonMiner,
    pico,
    woodbine,
    northEast,
    columbia,
    albany,
    hamilton,
    unionTwp,
    bend,
    gainesville,
    conyers,
    pottstown,
    stPete,
  ];
  assert.equal(filed27.filter((row) => row.reviewStatus === "published").length, 2);
  assert.equal(filed27.filter((row) => row.outcome === "killed").length, 1);
  assert.equal(filed27.filter((row) => row.outcome === "serious_injury").length, 1);
  assert.equal(pending27.filter((row) => row.reviewStatus === "pending").length, 16);
  assert.ok(filed27.every((row) => row.verified === true && row.ingestSource === "news"));
  assert.equal(news.filter((row) => /Jordan Lyttle|Brian Keith Maiese|Jerry Ross|Cherry Avenue/.test(`${row.title} ${row.summary}`)).length, 0);
  assert.equal(news.filter((row) => row.reviewStatus === "published").length, 348);
  assert.equal(news.filter((row) => row.reviewStatus === "pending").length, 222);
  assert.equal(news.length, 570);
  const ids27 = new Set(news.map((row) => row.id));
  assert.equal(ids27.size, news.length);
  const prepared27 = prepareImports(root);
  for (const row of [...filed27, ...pending27]) {
    assert.ok(
      prepared27.news.some((item) => item.id === row.id),
      row.id,
    );
  }
});

test("Dec 28 2026 desk sweep publishes Covington, Phoenix, and Houston and queues incomplete reports", () => {
  const news = JSON.parse(readFileSync(join(root, "data/crash-imports/news.json"), "utf8"));
  const byId = new Map(news.map((row) => [row.id, row]));

  const covington = byId.get("news-4811db2e0ccb4931");
  assert.equal(news.at(-118).id, covington.id);
  assert.equal(covington.reviewStatus, "published");
  assert.equal(covington.verified, true);
  assert.equal(covington.outcome, "killed");
  assert.equal(covington.city, "Covington");
  assert.equal(covington.occurredOn, "2026-12-26");
  assert.equal(covington.victimName, "Navion Wallace");
  assert.match(covington.summary, /Scott Street/);

  const phoenix = byId.get("news-408c1a59ccdb6d87");
  assert.equal(news.at(-117).id, phoenix.id);
  assert.equal(phoenix.reviewStatus, "published");
  assert.equal(phoenix.verified, true);
  assert.equal(phoenix.outcome, "serious_injury");
  assert.equal(phoenix.city, "Phoenix");
  assert.equal(phoenix.occurredOn, "2026-12-27");
  assert.match(phoenix.summary, /Glendale Avenue/);

  const houston = byId.get("news-c516f211caf19d0a");
  assert.equal(news.at(-116).id, houston.id);
  assert.equal(houston.reviewStatus, "published");
  assert.equal(houston.verified, true);
  assert.equal(houston.outcome, "serious_injury");
  assert.equal(houston.city, "Houston");
  assert.equal(houston.occurredOn, "2026-12-27");
  assert.match(houston.summary, /16100 block of Kuykendahl Road/);

  const newport = byId.get("news-19dfb3dcf438684c");
  assert.equal(news.at(-115).id, newport.id);
  assert.equal(newport.reviewStatus, "pending");
  assert.match(newport.context, /^Pending because no motor vehicle is stated/);

  const arlington = byId.get("news-cd3ef4e9868451d9");
  assert.equal(arlington.reviewStatus, "pending");
  assert.match(arlington.summary, /Candia Street/);
  assert.match(arlington.context, /law-firm post/);

  const central = byId.get("news-efe8de4ea5e8ebac");
  assert.equal(central.reviewStatus, "pending");
  assert.equal(central.latitude, null);
  assert.match(central.context, /unofficial reprints of a CHP log/);

  const beachwood = byId.get("news-3bef752ee6449f54");
  assert.equal(beachwood.reviewStatus, "pending");
  assert.match(beachwood.context, /no motor vehicle is stated/);

  const slippery = byId.get("news-9e882c736d39355b");
  assert.equal(slippery.reviewStatus, "pending");
  assert.match(slippery.context, /no motor vehicle is stated/);

  const fresno = byId.get("news-0d440a8a524b91c4");
  assert.equal(news.at(-86).id, fresno.id);
  assert.equal(fresno.reviewStatus, "pending");

  const filed28 = [covington, phoenix, houston];
  const pending28 = news.slice(-115, -85);
  assert.equal(filed28.filter((row) => row.reviewStatus === "published").length, 3);
  assert.equal(filed28.filter((row) => row.outcome === "killed").length, 1);
  assert.equal(filed28.filter((row) => row.outcome === "serious_injury").length, 2);
  assert.equal(pending28.filter((row) => row.reviewStatus === "pending").length, 30);
  assert.ok(filed28.every((row) => row.verified === true && row.ingestSource === "news"));
  assert.equal(news.filter((row) => /Brian Keith Maiese|16th Street and Glendale Avenue, Phoenix AZ/.test(`${row.title} ${row.summary}`)).length, 0);
  assert.equal(news.filter((row) => row.reviewStatus === "published").length, 348);
  assert.equal(news.filter((row) => row.reviewStatus === "pending").length, 222);
  assert.equal(news.length, 570);
  const ids28 = new Set(news.map((row) => row.id));
  assert.equal(ids28.size, news.length);
  const prepared28 = prepareImports(root);
  for (const row of [...filed28, ...pending28]) {
    assert.ok(
      prepared28.news.some((item) => item.id === row.id),
      row.id,
    );
  }
});

test("Dec 29 2026 desk sweep publishes confirmed crashes, promotes Taft, and queues incomplete reports", () => {
  const news = JSON.parse(readFileSync(join(root, "data/crash-imports/news.json"), "utf8"));
  const byId = new Map(news.map((row) => [row.id, row]));

  const harrington = byId.get("news-a9c4183b97cebc23");
  assert.equal(news.at(-85).id, harrington.id);
  assert.equal(harrington.reviewStatus, "published");
  assert.equal(harrington.verified, true);
  assert.equal(harrington.outcome, "killed");
  assert.equal(harrington.city, "West Warwick");
  assert.equal(harrington.occurredOn, "2026-12-27");
  assert.equal(harrington.victimName, "Nathan Harrington");
  assert.match(harrington.summary, /Legris Avenue/);

  const oakland = byId.get("news-d4b4da1616e1df30");
  assert.equal(oakland.reviewStatus, "published");
  assert.equal(oakland.occurredOn, "2026-12-25");
  assert.match(oakland.summary, /International Boulevard/);

  const walterboro = byId.get("news-8b15d5b8ad969f76");
  assert.equal(walterboro.reviewStatus, "published");
  assert.equal(walterboro.city, "Walterboro");
  assert.match(walterboro.summary, /South Jefferies Boulevard/);

  const santaRosa = byId.get("news-e8ad8c61f9f7bb36");
  assert.equal(santaRosa.reviewStatus, "published");
  assert.equal(santaRosa.outcome, "serious_injury");
  assert.match(santaRosa.summary, /College Avenue/);

  const murrieta = byId.get("news-439bf2c86b6a2f4d");
  assert.equal(murrieta.reviewStatus, "published");
  assert.match(murrieta.summary, /Kalmia Street/);

  const springfield = byId.get("news-e0fe7457eb17ac1e");
  assert.equal(springfield.reviewStatus, "published");
  assert.equal(springfield.city, "Springfield");
  assert.equal(springfield.stateCode, "MO");
  assert.match(springfield.summary, /West Norton Road/);

  const alejandro = byId.get("news-667d188e2cf15fc1");
  assert.equal(alejandro.reviewStatus, "published");
  assert.equal(alejandro.victimName, "Dario Alejandro");
  assert.equal(alejandro.city, "Tamarac");
  assert.equal(alejandro.occurredOn, "2026-07-19");

  const shepard = byId.get("news-e8d264eee345f607");
  assert.equal(shepard.reviewStatus, "published");
  assert.equal(shepard.fatalities, 2);
  assert.equal(shepard.victimName, "Calvin Shepard and Karalee Shepard");
  assert.equal(shepard.city, "Leroy Township");

  const illig = byId.get("news-f1ebbfe9a43e2918");
  assert.equal(illig.reviewStatus, "published");
  assert.equal(illig.victimName, "Jeff Illig");
  assert.equal(illig.occurredOn, "2026-05-13");
  assert.equal(illig.latitude, null);

  const taft = byId.get("news-0a927d70998a0bda");
  assert.equal(taft.reviewStatus, "published");
  assert.equal(taft.verified, true);
  assert.match(taft.context, /Promoted from pending row news-0a927d70998a0bda/);

  const cumberland = byId.get("news-47e41088861e8f7a");
  assert.equal(news.at(-76).id, cumberland.id);
  assert.equal(cumberland.reviewStatus, "pending");
  assert.match(cumberland.context, /injury is not stated/);

  const memphis = byId.get("news-5e5756861e8b6cee");
  assert.equal(memphis.reviewStatus, "pending");
  assert.match(memphis.summary, /Sycamore View/);

  const jeffersonville = byId.get("news-bc44f13b2a9cebac");
  assert.equal(jeffersonville.reviewStatus, "pending");
  assert.match(jeffersonville.context, /injury is not stated/);

  const kissimmee = byId.get("news-99beda5972198de2");
  assert.equal(kissimmee.reviewStatus, "pending");
  assert.match(kissimmee.context, /^Pending because no motor vehicle is stated/);

  const westminster = byId.get("news-a130125d4218aab2");
  assert.equal(news.at(-72).id, westminster.id);
  assert.equal(westminster.reviewStatus, "pending");
  assert.equal(westminster.occurredOn, "2026-12-08");
  assert.match(westminster.context, /injury is not clearly stated/);

  const filed29 = [harrington, oakland, walterboro, santaRosa, murrieta, springfield, alejandro, shepard, illig, taft];
  const pending29 = news.slice(-76, -71);
  assert.equal(filed29.filter((row) => row.reviewStatus === "published").length, 10);
  assert.equal(filed29.filter((row) => row.outcome === "killed").length, 6);
  assert.equal(pending29.filter((row) => row.reviewStatus === "pending").length, 5);
  assert.ok(filed29.every((row) => row.verified === true && row.ingestSource === "news"));
  assert.equal(news.filter((row) => /Camino Al Norte|mini bike|Skyline Boulevard in Oakland/.test(`${row.title} ${row.summary}`) && row.occurredOn >= "2026-12-25").length, 0);
  assert.equal(news.filter((row) => row.reviewStatus === "published").length, 348);
  assert.equal(news.filter((row) => row.reviewStatus === "pending").length, 222);
  assert.equal(news.length, 570);
  const ids29 = new Set(news.map((row) => row.id));
  assert.equal(ids29.size, news.length);
  const prepared29 = prepareImports(root);
  for (const row of [...filed29, ...pending29]) {
    assert.ok(
      prepared29.news.some((item) => item.id === row.id),
      row.id,
    );
  }
});

test("Dec 30 2026 desk sweep publishes confirmed crashes, updates identified victims, and queues incomplete reports", () => {
  const news = JSON.parse(readFileSync(join(root, "data/crash-imports/news.json"), "utf8"));
  const byId = new Map(news.map((row) => [row.id, row]));

  const irwindale = byId.get("news-bf8311c88001a314");
  assert.equal(news.at(-71).id, irwindale.id);
  assert.equal(irwindale.reviewStatus, "published");
  assert.equal(irwindale.verified, true);
  assert.equal(irwindale.outcome, "killed");
  assert.equal(irwindale.city, "Irwindale");
  assert.equal(irwindale.occurredOn, "2026-12-26");
  assert.equal(irwindale.vehicleType, "motorcycle");
  assert.equal(irwindale.driverStatus, "fled");
  assert.match(irwindale.summary, /Myrtle Avenue/);

  const santaAna = byId.get("news-b790c56086359f20");
  assert.equal(santaAna.reviewStatus, "published");
  assert.equal(santaAna.outcome, "killed");
  assert.equal(santaAna.city, "Santa Ana");
  assert.equal(santaAna.occurredOn, "2026-12-28");
  assert.equal(santaAna.victimAgeBand, "60–69");
  assert.match(santaAna.summary, /17th Street/);

  const tacoma = byId.get("news-16d95cd392fb8a3b");
  assert.equal(tacoma.reviewStatus, "published");
  assert.equal(tacoma.outcome, "killed");
  assert.equal(tacoma.severity, "critical");
  assert.equal(tacoma.victimName, "Kedric Jenkins");
  assert.equal(tacoma.city, "Tacoma");
  assert.match(tacoma.summary, /Pacific Avenue/);

  const edgewater = byId.get("news-6f244f6bc5a350c0");
  assert.equal(edgewater.reviewStatus, "published");
  assert.equal(edgewater.occurredOn, "2026-12-29");
  assert.equal(edgewater.driverStatus, "charged");
  assert.match(edgewater.summary, /India Palm Drive/);
  assert.match(edgewater.summary, /Wesley Vincent Winters/);
  assert.match(edgewater.context, /Tuesday, Dec. 29/);

  const hardeeville = byId.get("news-c3263a3df29859de");
  assert.equal(hardeeville.reviewStatus, "published");
  assert.equal(hardeeville.victimName, "Anthony Grant");
  assert.equal(hardeeville.city, "Hardeeville");
  assert.match(hardeeville.summary, /Levy Road/);

  const gary = byId.get("news-2f5862aa0079eba9");
  assert.equal(news.at(-66).id, gary.id);
  assert.equal(gary.reviewStatus, "published");
  assert.equal(gary.victimName, "Anthony Carmichael");
  assert.equal(gary.occurredOn, "2026-10-29");
  assert.equal(gary.city, "Gary");
  assert.match(gary.summary, /Taft Street/);

  const ocala = byId.get("news-656661349bd95300");
  assert.equal(ocala.reviewStatus, "published");
  assert.equal(ocala.victimName, "Giovanni Joseph Reynolds");
  assert.match(ocala.summary, /Wawa/);

  const westAdams = byId.get("news-14265b514b9bdc34");
  assert.equal(westAdams.reviewStatus, "pending");
  assert.equal(westAdams.victimName, "James Mattes");
  assert.match(westAdams.context, /^Pending because no moving motor vehicle was involved/);

  const panamaCity = byId.get("news-2a7ecb307a7b0808");
  assert.equal(news.at(-65).id, panamaCity.id);
  assert.equal(panamaCity.reviewStatus, "pending");
  assert.match(panamaCity.context, /neither a motor vehicle nor an injury is stated/);

  const milford = byId.get("news-23846fb167c08eb0");
  assert.equal(milford.reviewStatus, "pending");
  assert.equal(milford.occurredOn, "2026-12-29");
  assert.match(milford.context, /not the Nov. 19 published Milford crash/);

  const grandRapids = byId.get("news-dfda73f9844d68d5");
  assert.equal(grandRapids.reviewStatus, "pending");
  assert.match(grandRapids.context, /injury is not stated/);

  const laMesa = byId.get("news-dd2939366468fc67");
  assert.equal(laMesa.reviewStatus, "pending");
  assert.match(laMesa.summary, /Grossmont/);

  const atlanta = byId.get("news-42d5af19c24ff660");
  assert.equal(atlanta.reviewStatus, "pending");
  assert.match(atlanta.context, /does not state an injury/);

  const cape = byId.get("news-9001ef18f8722aed");
  assert.equal(cape.reviewStatus, "pending");
  assert.match(cape.context, /no motor vehicle is stated/);

  const gulfport = byId.get("news-8e47a120cb2e8132");
  assert.equal(gulfport.reviewStatus, "pending");
  assert.match(gulfport.summary, /Kelly Avenue/);

  const gainesville = byId.get("news-b1f315e6270e7dbf");
  assert.equal(gainesville.reviewStatus, "pending");
  assert.match(gainesville.context, /^Pending because no motor vehicle is stated/);

  const pompano = byId.get("news-8ce9fa8d35249db5");
  assert.equal(pompano.reviewStatus, "pending");
  assert.equal(pompano.occurredOn, "2026-12-28");
  assert.match(pompano.context, /not the Dec. 27 pending Pompano Beach/);

  const unionCity = byId.get("news-54028620b1f801b5");
  assert.equal(unionCity.reviewStatus, "pending");
  assert.equal(unionCity.latitude, null);
  assert.match(unionCity.context, /injury is not stated/);

  const pcb = byId.get("news-835818351094167c");
  assert.equal(news.at(-55).id, pcb.id);
  assert.equal(pcb.reviewStatus, "pending");
  assert.match(pcb.context, /vehicle involvement and injury are unclear/);

  const filed30 = [irwindale, santaAna, tacoma, edgewater, hardeeville, gary];
  const pending30 = news.slice(-65, -54);
  assert.equal(filed30.filter((row) => row.reviewStatus === "published").length, 6);
  assert.equal(filed30.filter((row) => row.outcome === "killed").length, 5);
  assert.equal(filed30.filter((row) => row.outcome === "serious_injury").length, 1);
  assert.equal(pending30.filter((row) => row.reviewStatus === "pending").length, 11);
  assert.ok(filed30.every((row) => row.verified === true && row.ingestSource === "news"));
  assert.equal(news.filter((row) => /Court and Griswold|Lake Butler|Five Guys Pier Park no injuries/.test(`${row.title} ${row.summary}`)).length, 0);
  assert.equal(news.filter((row) => row.reviewStatus === "published").length, 348);
  assert.equal(news.filter((row) => row.reviewStatus === "pending").length, 222);
  assert.equal(news.length, 570);
  const ids30 = new Set(news.map((row) => row.id));
  assert.equal(ids30.size, news.length);
  const prepared30 = prepareImports(root);
  for (const row of [...filed30, ...pending30, ocala, westAdams]) {
    assert.ok(
      prepared30.news.some((item) => item.id === row.id),
      row.id,
    );
  }
});

test("Dec 31 2026 desk sweep publishes confirmed crashes, updates Tacoma and Edgewater, promotes Shrestha, and queues incomplete reports", () => {
  const news = JSON.parse(readFileSync(join(root, "data/crash-imports/news.json"), "utf8"));
  const byId = new Map(news.map((row) => [row.id, row]));

  const sanAntonio = byId.get("news-db4e385a0d17b36e");
  assert.equal(news.at(-54).id, sanAntonio.id);
  assert.equal(sanAntonio.reviewStatus, "published");
  assert.equal(sanAntonio.outcome, "killed");
  assert.equal(sanAntonio.city, "San Antonio");
  assert.equal(sanAntonio.occurredOn, "2026-12-31");
  assert.equal(sanAntonio.driverStatus, "fled");
  assert.match(sanAntonio.summary, /Timber Path/);

  const danner = byId.get("news-a712640b955f0d59");
  assert.equal(danner.reviewStatus, "published");
  assert.equal(danner.victimName, "Taiwan Danner");
  assert.equal(danner.city, "Elkhart County");
  assert.match(danner.summary, /Elk Park Drive/);

  const mesa = byId.get("news-66e5a0106c569391");
  assert.equal(mesa.reviewStatus, "published");
  assert.equal(mesa.outcome, "killed");
  assert.equal(mesa.city, "Mesa");
  assert.equal(mesa.victimAgeBand, "10–19");
  assert.match(mesa.summary, /Extension Road/);
  assert.equal(news.filter((row) => /Female bicyclist seriously hurt in Mesa/.test(`${row.title} ${row.summary}`)).length, 0);

  const paragould = byId.get("news-9db0a09ef1ee871d");
  assert.equal(paragould.reviewStatus, "published");
  assert.equal(paragould.victimName, "Robert Dale");
  assert.match(paragould.summary, /bicycle/);
  assert.match(paragould.context, /pedestrian/);

  const corpus = byId.get("news-b951fe88b5d7043f");
  assert.equal(corpus.reviewStatus, "published");
  assert.equal(corpus.helmet, "no");
  assert.equal(corpus.city, "Corpus Christi");
  assert.match(corpus.summary, /3500 block/);

  const kansasCity = byId.get("news-fe9d8a6166f13696");
  assert.equal(kansasCity.reviewStatus, "published");
  assert.equal(kansasCity.occurredOn, "2026-12-22");
  assert.equal(kansasCity.driverStatus, "fled");
  assert.match(kansasCity.summary, /Myrtle Avenue/);

  const tacoma = byId.get("news-16d95cd392fb8a3b");
  assert.equal(tacoma.outcome, "killed");
  assert.equal(tacoma.victimName, "Kedric Jenkins");

  const edgewater = byId.get("news-6f244f6bc5a350c0");
  assert.equal(edgewater.driverStatus, "charged");
  assert.match(edgewater.summary, /Wesley Vincent Winters/);

  const suman = byId.get("news-09b7b6a969951080");
  assert.equal(suman.reviewStatus, "published");
  assert.equal(suman.city, "Union Township");
  assert.match(suman.context, /East Broadway Road/);

  const pending31 = ["news-4165bb4fa8ce1e65", "news-a171265a19312a64", "news-b5bd5df0451735e6", "news-6c97668bc44333af", "news-104cd9f736d1e8c3", "news-2e0f4eb60806eec6", "news-a55ade6ece8832d8", "news-0ba30aaac0834609", "news-0ecd68c6c779d1dd", "news-c0852b79b5d1ffb9", "news-042e2774ef63cc42", "news-7a1752d38096018a", "news-823a71667e91d1ee", "news-5c0e7c69510fbebd"].map((id) => byId.get(id));
  assert.equal(news.at(-48).id, pending31[0].id);
  assert.equal(news.at(-35).id, pending31.at(-1).id);
  assert.ok(pending31.every((row) => row.reviewStatus === "pending" && row.verified === false));
  assert.match(pending31[0].context, /Scanner only/);
  assert.match(byId.get("news-2e0f4eb60806eec6").context, /not the Dec. 31 published Grissom Road death/);
  assert.match(byId.get("news-0ba30aaac0834609").context, /location is missing/);

  const filed31 = ["news-db4e385a0d17b36e", "news-a712640b955f0d59", "news-66e5a0106c569391", "news-9db0a09ef1ee871d", "news-b951fe88b5d7043f", "news-fe9d8a6166f13696"].map((id) => byId.get(id));
  assert.equal(filed31.filter((row) => row.reviewStatus === "published").length, 6);
  assert.equal(filed31.filter((row) => row.outcome === "killed").length, 5);
  assert.equal(filed31.filter((row) => row.outcome === "serious_injury").length, 1);
  assert.equal(pending31.filter((row) => row.reviewStatus === "pending").length, 14);
  assert.ok(filed31.every((row) => row.verified === true && row.ingestSource === "news"));
  assert.equal(news.filter((row) => /Brook Highland|New Hampshire Avenue and Lockwood|Court and Griswold/.test(`${row.title} ${row.summary}`) && row.occurredOn >= "2026-12-29").length, 0);
  assert.equal(news.filter((row) => row.reviewStatus === "published").length, 348);
  assert.equal(news.filter((row) => row.reviewStatus === "pending").length, 222);
  assert.equal(news.length, 570);
  const ids31 = new Set(news.map((row) => row.id));
  assert.equal(ids31.size, news.length);
  const prepared31 = prepareImports(root);
  for (const row of [...filed31, ...pending31, tacoma, edgewater, suman]) {
    assert.ok(
      prepared31.news.some((item) => item.id === row.id),
      row.id,
    );
  }
});

test("Jan 1 2027 desk sweep publishes the San Antonio parking-lot injury, names Corpus Christi and Santa Barbara riders, and queues incomplete reports", () => {
  const news = JSON.parse(readFileSync(join(root, "data/crash-imports/news.json"), "utf8"));
  const byId = new Map(news.map((row) => [row.id, row]));

  const acme = byId.get("news-f956d499818c1105");
  assert.equal(news.at(-34).id, acme.id);
  assert.equal(acme.reviewStatus, "published");
  assert.equal(acme.verified, true);
  assert.equal(acme.occurredOn, "2026-12-30");
  assert.equal(acme.city, "San Antonio");
  assert.equal(acme.outcome, "serious_injury");
  assert.equal(acme.driverStatus, "fled");
  assert.equal(acme.victimAgeBand, "0–9");
  assert.match(acme.summary, /South Acme Road/);
  assert.match(acme.context, /not the Dec. 31 published Grissom Road/);

  const corpus = byId.get("news-b951fe88b5d7043f");
  assert.equal(corpus.victimName, "Tyrell Simmons");
  assert.equal(corpus.reviewStatus, "published");
  assert.match(corpus.summary, /Tyrell Simmons, 42/);
  assert.equal(news.filter((row) => row.city === "Corpus Christi" && row.occurredOn === "2026-12-29").length, 1);

  const vallejo = byId.get("news-5b2e7d5964082b1c");
  assert.equal(vallejo.victimName, 'Andre "Dre" Simon Vallejo');
  assert.equal(vallejo.reviewStatus, "published");
  assert.match(vallejo.summary, /Vallejo/);
  assert.equal(news.filter((row) => row.id === "news-5b2e7d5964082b1c").length, 1);

  const pending1 = ["news-29b89279947564dd", "news-37ec26f34feec15c", "news-830f237ddbe42dd5", "news-a5aece39d0163f69", "news-201d5eeb6ac40144", "news-69dd5b6c01b36632", "news-a80e8f0ce1b4f244", "news-754d2d8704483dd0", "news-5ccf10785d6192c1", "news-2ae642389fd5da0f", "news-adf9c31d85be3157", "news-2ab29f63f3d116bf", "news-b1eb8c25c7463771", "news-5f0de7ca676aebe8", "news-8774886267af6ad0", "news-03c581a76cf522b7"].map((id) => byId.get(id));
  assert.equal(news.at(-33).id, pending1[0].id);
  assert.equal(news.at(-18).id, pending1.at(-1).id);
  assert.ok(pending1.every((row) => row.reviewStatus === "pending" && row.verified === false));
  assert.match(byId.get("news-29b89279947564dd").context, /^Pending because an injury is not stated/);
  assert.equal(byId.get("news-29b89279947564dd").victimName, "Zachary Szymeczek");
  assert.match(byId.get("news-37ec26f34feec15c").context, /^Pending because an injury is not stated/);
  assert.match(byId.get("news-830f237ddbe42dd5").context, /Scanner only/);
  assert.match(byId.get("news-2ae642389fd5da0f").context, /^Pending because no motor vehicle was involved/);
  assert.equal(byId.get("news-2ae642389fd5da0f").victimName, "Donald Probasco");
  assert.equal(byId.get("news-2ae642389fd5da0f").outcome, "killed");

  assert.equal(news.filter((row) => row.reviewStatus === "published" && row.id === acme.id).length, 1);
  assert.equal([acme].filter((row) => row.outcome === "killed").length, 0);
  assert.equal([acme].filter((row) => row.outcome === "serious_injury").length, 1);
  assert.equal(pending1.length, 16);
  assert.equal(news.filter((row) => /Bay Circle|Locust Avenue|snowplow|Central and Indian School|14th and Cincinnati/.test(`${row.title} ${row.summary}`)).length, 0);
  assert.equal(news.filter((row) => row.reviewStatus === "published").length, 348);
  assert.equal(news.filter((row) => row.reviewStatus === "pending").length, 222);
  assert.equal(news.length, 570);
  const ids1 = new Set(news.map((row) => row.id));
  assert.equal(ids1.size, news.length);
  const prepared1 = prepareImports(root);
  for (const row of [acme, corpus, vallejo, ...pending1]) {
    assert.ok(
      prepared1.news.some((item) => item.id === row.id),
      row.id,
    );
  }
});

test("Jan 2 2027 desk sweep publishes Haskell County and Dunwoody, and queues incomplete reports", () => {
  const news = JSON.parse(readFileSync(join(root, "data/crash-imports/news.json"), "utf8"));
  const byId = new Map(news.map((row) => [row.id, row]));

  const haskell = byId.get("news-6f2c857a6581b935");
  assert.equal(news.at(-17).id, haskell.id);
  assert.equal(haskell.reviewStatus, "published");
  assert.equal(haskell.verified, true);
  assert.equal(haskell.occurredOn, "2027-01-01");
  assert.equal(haskell.city, "Haskell County");
  assert.equal(haskell.outcome, "killed");
  assert.equal(haskell.victimName, "Joseph Bahr");
  assert.equal(haskell.fatalities, 1);
  assert.equal(haskell.latitude, null);
  assert.match(haskell.summary, /Highway 9/);

  const dunwoody = byId.get("news-ed0af843cb4892b7");
  assert.equal(dunwoody.reviewStatus, "published");
  assert.equal(dunwoody.verified, true);
  assert.equal(dunwoody.city, "Dunwoody");
  assert.equal(dunwoody.occurredOn, "2027-01-01");
  assert.equal(dunwoody.outcome, "serious_injury");
  assert.equal(dunwoody.driverStatus, "charged");
  assert.equal(dunwoody.victimAgeBand, "10–19");
  assert.match(dunwoody.summary, /Cotillion Drive/);

  const pending2 = ["news-2fa2810f0ef46ff8", "news-f5fa013f9a5e789b", "news-28b438be63ac2ca6", "news-fd9e2eeb49eec3d1", "news-c0c9d95b119b275d", "news-2f09cb84070c907a", "news-5eb9146f582449ca", "news-e7f66f777773e59b", "news-ffd074b4ca2ead87", "news-f57f719e5bdd5c7e", "news-c445143598a43d00", "news-ffecfb705821bbd2", "news-77ae1ef87f04a6b3", "news-f0f8c591ffc8f229", "news-8772dfa88bdf9ece"].map((id) => byId.get(id));
  assert.equal(news.at(-15).id, pending2[0].id);
  assert.equal(news.at(-1).id, pending2.at(-1).id);
  assert.ok(pending2.every((row) => row.reviewStatus === "pending" && row.verified === false));
  assert.match(byId.get("news-2fa2810f0ef46ff8").context, /^Pending because it remains unclear whether the injured person was the cyclist/);
  assert.match(byId.get("news-f5fa013f9a5e789b").context, /Scanner only/);
  assert.equal(byId.get("news-28b438be63ac2ca6").occurredOn, "2026-12-31");
  assert.match(byId.get("news-28b438be63ac2ca6").context, /not the pending Johnson Street/);
  assert.equal(byId.get("news-fd9e2eeb49eec3d1").occurredOn, "2027-01-01");
  assert.match(byId.get("news-c0c9d95b119b275d").context, /injury is not stated/);
  assert.match(byId.get("news-2f09cb84070c907a").context, /^Pending because no motor vehicle was involved/);
  assert.equal(byId.get("news-f57f719e5bdd5c7e").occurredOn, "2027-01-01");
  assert.match(byId.get("news-ffecfb705821bbd2").context, /injury is not confirmed/);
  assert.match(byId.get("news-f0f8c591ffc8f229").context, /^Pending because no motor vehicle was involved/);
  assert.equal(byId.get("news-8772dfa88bdf9ece").city, "August");
  assert.match(byId.get("news-8772dfa88bdf9ece").context, /unofficial reprints of a CHP log/);

  const filed2 = [haskell, dunwoody];
  assert.equal(filed2.filter((row) => row.reviewStatus === "published").length, 2);
  assert.equal(filed2.filter((row) => row.outcome === "killed").length, 1);
  assert.equal(filed2.filter((row) => row.outcome === "serious_injury").length, 1);
  assert.equal(pending2.length, 15);
  assert.equal(news.filter((row) => /95th and Ashland|Injury crash involving bicyclist in Toledo/.test(`${row.title} ${row.summary}`)).length, 0);
  assert.equal(news.filter((row) => row.city === "Toledo" && row.occurredOn === "2027-01-01").length, 1);
  assert.equal(news.filter((row) => row.reviewStatus === "published").length, 348);
  assert.equal(news.filter((row) => row.reviewStatus === "pending").length, 222);
  assert.equal(news.length, 570);
  const ids2 = new Set(news.map((row) => row.id));
  assert.equal(ids2.size, news.length);
  const prepared2 = prepareImports(root);
  for (const row of [...filed2, ...pending2]) {
    assert.ok(
      prepared2.news.some((item) => item.id === row.id),
      row.id,
    );
  }
});
