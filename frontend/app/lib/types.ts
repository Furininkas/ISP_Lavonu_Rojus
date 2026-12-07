export type Role = 'Klientas' | 'Darbuotojas' | 'Tiekejas';
export type Busena = 'Naujas' | 'Patvirtintas' | 'Apmoketas' | 'Atsauktas';

export type Naudotojas = {
  id: number; vardas: string; pavarde: string; slapyvardis: string; elPastas: string; telefonoNr: string | null;
  adresas: string | null; gimimoData: string | null; tipas: Role; busena: boolean; sukurimoData: string;
  paskutinioPrisijungimoData: string | null; tiekejasId: number | null;
};

export type Preke = {
  id: number; pavadinimas: string; kaina: number; kategorija: string | null; aprasas: string | null; spalva: string | null;
  nuotrauka: string | null; likutis: number; tiekejasId: number; tiekejas: string;
};

export type Paslauga = {
  id: number; pavadinimas: string; aprasymas: string | null; tipas: string | null; kaina: number; vieta: string | null;
  trukmeMin: number; busena: boolean; tiekejasId: number; tiekejas: string;
};

export type Tiekejas = { id: number; pavadinimas: string; adresas: string | null; elPastas: string | null; telefonoNr: string | null };

export type Likutis = { prekeId: number; pavadinimas: string; likutis: number; rezervuota: number; laisva: number; pasibaige: boolean };

export type Velionis = { id: number; vardas: string; pavarde: string; gimimoData: string | null; mirtiesData: string | null; laidojimoData: string | null };

export type UzsakymoEilute = {
  id: number; numeris: string; data: string; suma: number; busena: Busena; velionis: string; klientas: string;
  prekiu: number; paslaugu: number; artimiausiaData: string | null;
};

export type PrekesEilute = { id: number; prekeId: number; pavadinimas: string; kategorija: string | null; vienetoKaina: number; kiekis: number; nuolaida: number; suma: number };
export type PaslaugosEilute = {
  id: number; paslaugaId: number; pavadinimas: string; tipas: string | null; tiekejas: string | null; vienetoKaina: number;
  kiekis: number; nuolaida: number; vykdymoData: string; pradziosLaikas: string | null; vieta: string | null; suma: number;
};

export type Uzsakymas = {
  id: number; numeris: string; data: string; suma: number; pvm: number; sumaBePvm: number; busena: Busena;
  pastabos: string | null; biudzetas: number | null;
  klientas: { id: number; vardas: string; pavarde: string; elPastas: string; telefonoNr: string | null; adresas: string | null };
  velionis: Velionis;
  prekes: PrekesEilute[]; paslaugos: PaslaugosEilute[];
  saskaita: { id: number; sfNumeris: string; data: string } | null;
  marsrutai: { id: number; pradziosAdresas: string; pabaigosAdresas: string; atstumas: number; numatomaTrukme: number }[];
  galimaRedaguoti: boolean; galimaAtsaukti: boolean;
};

export type Saskaita = {
  sfNumeris: string; data: string; apmokejimoTerminas: string;
  pardavejas: { pavadinimas: string; imonesKodas: string; pvmKodas: string; adresas: string; elPastas: string };
  pirkejas: { vardas: string; elPastas: string; adresas: string; imonesKodas: string };
  uzsakymasId: number; uzsakymoNumeris: string;
  eilutes: { pavadinimas: string; kiekis: number; vienetoKaina: number; nuolaida: number; suma: number }[];
  sumaBePvm: number; pvm: number; pvmTarifas: number; viso: number;
};

export type KategorijosInfo = { pavadinimas: string; kiekis: number; nuoKainos: number; uzsakyme: boolean };
export type OptimizavimoForma = { biudzetas: number | null; suma: number; prekiuKategorijos: KategorijosInfo[]; paslauguTipai: KategorijosInfo[] };
export type VariantoEilute = { tipas: 'preke' | 'paslauga'; id: number; pavadinimas: string; kategorija: string; kaina: number; tiekejas: string | null };
export type Variantas = { pavadinimas: string; suma: number; eilutes: VariantoEilute[] };
export type OptimizavimoRezultatas = { rasta: boolean; biudzetas: number; minimaliSuma: number; variantai: Variantas[] };

export type TvarkarascioIrasas = {
  data: string; laikas: string | null; paslauga: string; vieta: string | null; trukmeMin: number; velionis: string;
  klientas: string; tiekejas: string; uzsakymasId: number; busena: Busena;
};

export type Priminimas = { id: number; data: string; atminimoPavadinimas: string; atminimoData: string; tekstas: string | null; issiustas: boolean; velionisId: number; velionis: string };

export type Kortele = { pavadinimas: string; reiksme: string; pastaba: string };

export type MarsrutoTaskas = { adresas: string; platuma: number; ilguma: number };
export type Marsrutas = {
  taskai: MarsrutoTaskas[];
  atkarpos: { nuo: MarsrutoTaskas; iki: MarsrutoTaskas; atstumasKm: number; trukmeMin: number }[];
  atstumasKm: number; trukmeMin: number; geometrija: [number, number][];
};
