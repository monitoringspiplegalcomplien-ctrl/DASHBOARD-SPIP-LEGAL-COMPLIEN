// Template P2H (Pemeriksaan dan Perawatan Harian) per jenis alat.
// Tiap poin: { g: kelompok, t: teks poin, k: true bila KRITIS }.
// Poin kritis yang rusak otomatis membuat status unit "Tidak layak operasi" (STOP, lapor pengawas).
// Poin biasa yang rusak membuat status "Layak dengan catatan".
//
// Dasar rujukan (dicantumkan di form dan hasil):
//  - Permenaker No. 8 Tahun 2020 tentang K3 Pesawat Angkat dan Angkut (forklift, crane, overhead crane)
//  - Permenaker No. 38 Tahun 2016 tentang K3 Pesawat Tenaga dan Produksi
//  - Permenaker No. 37 Tahun 2016 tentang K3 Bejana Tekanan dan Tangki Timbun (receiver kompresor, tabung gas)
//  - Kepmen ESDM No. 1827 K/30/MEM/2018 tentang Pedoman Pelaksanaan Kaidah Teknik Pertambangan yang Baik
//  - Buku manual pabrikan dan SOP / JSA perusahaan
// Isi poin disusun dari praktik umum P2H dan rujukan di atas. Sebelum dipakai resmi, minta Ahli K3 / HSE / KTT
// menelaah dan menyesuaikan dengan SOP perusahaan. Mengubah poin cukup dengan menyunting file ini.

const P = (g, rows) => rows.map(([t, k]) => ({ g, t, k: !!k }));

const OPERATOR_SIO = P('Operator', [
  ['Operator sehat, cukup istirahat, tidak mengantuk dan tidak dalam pengaruh obat atau alkohol (fit to work)', 1],
  ['Operator memiliki SIO / lisensi operator yang masih berlaku untuk alat ini', 1],
  ['APD lengkap dan layak: helm, sepatu safety, rompi, kacamata, sarung tangan', 1],
]);
const OPERATOR_UMUM = P('Operator', [
  ['Operator sehat, cukup istirahat, tidak mengantuk dan tidak dalam pengaruh obat atau alkohol (fit to work)', 1],
  ['APD lengkap dan layak sesuai pekerjaan', 1],
]);

const KENDARAAN = P('Kendaraan', [
  ['Rem servis dan rem parkir berfungsi baik', 1],
  ['Kemudi (steering) normal, tidak oblak', 1],
  ['Ban / roda: tekanan cukup, tidak sobek, baut roda lengkap dan kencang', 1],
  ['Sabuk pengaman (seat belt) ada dan berfungsi', 1],
  ['Klakson berfungsi', 1],
  ['Alarm mundur (reverse alarm) berfungsi', 1],
  ['Lampu utama, lampu rem, lampu sein dan lampu putar (rotary / strobe) menyala', 1],
  ['Spion tidak pecah dan dapat diatur', 0],
  ['Kaca dan kabin bersih, pandangan operator tidak terhalang', 0],
  ['APAR tersedia, segel utuh, jarum tekanan di zona hijau', 1],
]);

const MESIN = P('Mesin dan fluida', [
  ['Level oli mesin sesuai batas pada dipstick', 0],
  ['Level air radiator / coolant cukup, tanpa kebocoran', 0],
  ['Level oli hidrolik cukup', 1],
  ['Tidak ada kebocoran oli, bahan bakar atau cairan di bawah unit', 1],
  ['Tali kipas (fan belt) dan selang tidak retak atau kendur', 0],
  ['Indikator panel (suhu, tekanan oli, alarm) normal saat mesin hidup', 1],
  ['Tidak ada suara atau getaran tidak wajar saat mesin hidup', 0],
]);

export const P2H_TEMPLATES = [
  {
    key: 'forklift',
    name: 'Forklift',
    meter: 'HM',
    ref: 'Permenaker 8/2020 (Pesawat Angkat dan Angkut); KepmenESDM 1827 K/30/MEM/2018; manual pabrikan',
    kw: 'forklift,fork lift',
    items: [
      ...OPERATOR_SIO,
      ...P('Dokumen', [
        ['Stiker / sertifikat uji riksa dan izin layak operasi unit masih berlaku', 1],
        ['Pelat kapasitas angkat (load capacity plate) terpasang dan terbaca', 1],
      ]),
      ...MESIN,
      ...P('Mast, garpu dan rantai', [
        ['Garpu (fork) tidak retak, bengkok atau aus berlebihan; pengunci garpu terpasang', 1],
        ['Mast dan rantai angkat tidak retak, kendur atau berkarat; pelumasan cukup', 1],
        ['Silinder hidrolik (angkat dan tilt) dan selang tanpa bocor', 1],
        ['Sandaran beban (load backrest) dan pelindung operator (overhead guard) utuh', 1],
        ['Tuas angkat, turun dan miring (tilt) bekerja halus tanpa tersendat', 1],
      ]),
      ...KENDARAAN,
    ],
  },
  {
    key: 'merlo',
    name: 'Merlo (Telehandler)',
    meter: 'HM',
    ref: 'Permenaker 8/2020 (Pesawat Angkat dan Angkut); KepmenESDM 1827 K/30/MEM/2018; manual pabrikan',
    kw: 'merlo,telehandler,telescopic handler',
    items: [
      ...OPERATOR_SIO,
      ...P('Dokumen', [
        ['Stiker / sertifikat uji riksa dan izin layak operasi unit masih berlaku', 1],
        ['Tabel beban (load chart) terpasang di kabin dan terbaca', 1],
      ]),
      ...MESIN,
      ...P('Boom, attachment dan stabilizer', [
        ['Boom teleskopik: tidak bengkok, retak atau bocor; ekstensi dan retraksi mulus', 1],
        ['Indikator momen beban (LMI) / alarm kelebihan beban berfungsi', 1],
        ['Attachment (garpu, keranjang, hook) terpasang dan pin pengunci quick-hitch terkunci', 1],
        ['Outrigger / stabilizer berfungsi dan bantalan (pad) tersedia', 1],
        ['Silinder hidrolik dan selang boom tanpa bocor', 1],
        ['Pelindung kabin (ROPS / FOPS) utuh dan pintu dapat dikunci', 1],
      ]),
      ...KENDARAAN,
    ],
  },
  {
    key: 'crane-truck',
    name: 'Crane Truck (Truck Mounted Crane)',
    meter: 'HM',
    ref: 'Permenaker 8/2020 (Pesawat Angkat dan Angkut); KepmenESDM 1827 K/30/MEM/2018; manual pabrikan',
    kw: 'crane truck,truck crane,truck mounted,boom truck,mobile crane',
    items: [
      ...OPERATOR_SIO,
      ...P('Dokumen', [
        ['Stiker / sertifikat uji riksa dan izin layak operasi unit masih berlaku', 1],
        ['Tabel beban (load chart) terpasang dan terbaca; juru ikat (rigger) tersedia', 1],
      ]),
      ...MESIN,
      ...P('Crane dan alat bantu angkat', [
        ['Outrigger / stabilizer keluar penuh, pad dasar rata dan kuat, level air (bubble) di tengah', 1],
        ['Boom: tidak bengkok, retak atau bocor; pelumasan cukup', 1],
        ['Wire rope tidak kusut, putus kawat, pipih atau berkarat; sambungan dan klem aman', 1],
        ['Kait (hook) tidak aus atau terbuka; pengunci kait (safety latch) berfungsi', 1],
        ['Alarm kelebihan beban / LMI dan limit switch over-hoist berfungsi', 1],
        ['Sling, shackle dan alat bantu angkat tidak rusak dan bertanda kapasitas', 1],
        ['Silinder hidrolik dan selang crane tanpa bocor', 1],
        ['Tuas / remote kontrol responsif dan tombol darurat berfungsi', 1],
        ['Area angkat diberi batas (barikade), tidak ada orang di bawah beban', 1],
      ]),
      ...KENDARAAN,
    ],
  },
  {
    key: 'overhead-crane',
    name: 'Over Head Crane',
    meter: '',
    ref: 'Permenaker 8/2020 (Pesawat Angkat dan Angkut); KepmenESDM 1827 K/30/MEM/2018; manual pabrikan',
    kw: 'overhead crane,over head crane,overhead,over head,gantry crane',
    items: [
      ...OPERATOR_SIO,
      ...P('Dokumen', [
        ['Stiker / sertifikat uji riksa dan izin layak operasi unit masih berlaku', 1],
        ['Pelat kapasitas (SWL) terpasang dan terbaca', 1],
      ]),
      ...P('Hoist dan alat bantu angkat', [
        ['Rem hoist menahan beban dan tidak selip saat diuji tanpa beban', 1],
        ['Limit switch atas dan bawah berfungsi', 1],
        ['Wire rope / rantai tidak kusut, putus kawat, pipih, berkarat atau terpuntir', 1],
        ['Kait (hook) tidak aus atau terbuka; pengunci kait (safety latch) berfungsi', 1],
        ['Sling, shackle dan alat bantu angkat tidak rusak dan bertanda kapasitas', 1],
        ['Tidak ada kebocoran oli pada gearbox hoist', 0],
      ]),
      ...P('Gerak dan struktur', [
        ['Gerak naik, turun, traveling dan cross-travel halus, tanpa suara atau getaran tidak wajar', 1],
        ['Rel (runway), bumper dan stopper ujung rel utuh dan kencang', 1],
        ['Bagian struktur (girder, end carriage) tidak retak atau berkarat parah', 1],
      ]),
      ...P('Kontrol dan kelistrikan', [
        ['Tombol darurat (emergency stop) berfungsi', 1],
        ['Pendant / remote kontrol dan kabelnya utuh; tombol arah berfungsi dan kembali ke netral', 1],
        ['Alarm / lampu peringatan gerak berfungsi', 0],
        ['Panel listrik tertutup, tidak ada kabel terkelupas, grounding terpasang', 1],
      ]),
      ...P('Area kerja', [
        ['Area di bawah lintasan beban bebas dari orang dan barang yang menghalangi', 1],
        ['APAR tersedia dan jarum tekanan di zona hijau', 0],
      ]),
    ],
  },
  {
    key: 'air-compressor',
    name: 'Air Compressor',
    meter: 'Jam kerja',
    ref: 'Permenaker 38/2016 (Pesawat Tenaga dan Produksi); Permenaker 37/2016 (Bejana Tekanan); manual pabrikan',
    kw: 'air compressor,compressor,kompresor',
    items: [
      ...OPERATOR_UMUM,
      ...P('Dokumen', [
        ['Surat izin / sertifikat pemeriksaan dan pengujian pesawat tenaga serta tangki udara (receiver) masih berlaku', 1],
        ['Plat data (nameplate) dan batas tekanan kerja maksimum tangki terbaca', 1],
      ]),
      ...P('Tekanan dan keselamatan', [
        ['Manometer (pressure gauge) berfungsi dan jarum kembali ke nol', 1],
        ['Katup pengaman (safety valve) tidak macet dan segel utuh', 1],
        ['Pressure switch memutus pada tekanan yang ditetapkan', 1],
        ['Air kondensat pada tangki dan filter sudah dibuang (drain)', 1],
        ['Tangki receiver tidak penyok, retak atau berkarat parah; tidak ada kebocoran', 1],
      ]),
      ...P('Mesin', [
        ['Level oli kompresor sesuai batas', 0],
        ['Level bahan bakar / oli mesin / coolant cukup (bila bermesin diesel)', 0],
        ['Filter udara bersih dan terpasang', 0],
        ['Belt dan pelindung bagian bergerak (guard) terpasang dan utuh', 1],
        ['Tidak ada suara, getaran atau panas berlebih yang tidak wajar saat unit hidup', 1],
      ]),
      ...P('Selang dan kelistrikan', [
        ['Selang udara dan sambungan (coupling) tidak retak atau bocor; pengaman sambungan (whip check) terpasang', 1],
        ['Kabel, panel, tombol darurat dan grounding baik (bila bertenaga listrik)', 1],
        ['Ventilasi unit memadai; pelindung telinga tersedia di sekitar unit', 0],
      ]),
    ],
  },
  {
    key: 'welding-machine',
    name: 'Welding Machine (Mesin Las)',
    meter: 'Jam kerja',
    ref: 'Permenaker 38/2016 (Pesawat Tenaga dan Produksi); SOP pekerjaan panas (hot work) perusahaan; manual pabrikan',
    kw: 'welding machine,mesin las,welding,genset las',
    items: [
      ...OPERATOR_UMUM,
      ...P('Unit mesin las', [
        ['Body mesin tidak retak, tertutup rapat, tidak ada bagian listrik terbuka', 1],
        ['Grounding body mesin terpasang', 1],
        ['Saklar ON/OFF dan pengatur arus berfungsi, indikator normal', 1],
        ['Kipas pendingin berputar dan lubang ventilasi tidak tertutup', 0],
        ['Level bahan bakar, oli dan coolant cukup (bila bermesin)', 0],
        ['Tidak ada kebocoran bahan bakar atau oli di bawah unit (bila bermesin)', 1],
        ['Tidak ada bau gosong, percikan atau panas berlebih dari unit', 1],
      ]),
      ...P('Kabel dan perlengkapan', [
        ['Kabel elektroda dan kabel massa: isolasi utuh, tidak terkelupas, sambungan kencang', 1],
        ['Pemegang elektroda (stinger) dan klem massa baik, isolasi tidak retak', 1],
        ['Kabel tidak tergeletak di jalur lalu lintas, genangan air atau terkena percikan', 1],
      ]),
      ...P('Area kerja', [
        ['Area las bebas bahan mudah terbakar dalam radius aman; izin kerja panas tersedia', 1],
        ['APAR tersedia dan jarum tekanan di zona hijau', 1],
        ['APD las lengkap: helm las, sarung tangan, apron, sepatu; tirai las terpasang bila perlu', 1],
        ['Ventilasi / pengisap asap las memadai', 0],
      ]),
    ],
  },
  {
    key: 'gas-las',
    name: 'Blander / Brander Las dan Tabung Asetilen - Oksigen',
    meter: '',
    ref: 'Permenaker 37/2016 (Bejana Tekanan, termasuk tabung gas); SOP pekerjaan panas (hot work) perusahaan',
    kw: 'gas las,blander,brander,asetilen,acetylene,oksigen,oxygen,tabung las,las potong',
    items: [
      ...OPERATOR_UMUM,
      ...P('Tabung gas', [
        ['Tabung berdiri tegak, diikat (rantai / troli) dan tidak terkena panas langsung', 1],
        ['Tabung bertanda warna / label gas yang jelas dan masih dalam masa uji berkala', 1],
        ['Tutup pelindung katup (cap) terpasang saat tabung tidak dipakai', 0],
        ['Tabung oksigen dan asetilen dipisah atau disekat; jarak aman terpenuhi', 1],
        ['Tidak ada oli atau gemuk pada katup, regulator dan sambungan oksigen', 1],
      ]),
      ...P('Regulator, selang dan brander', [
        ['Regulator dan manometer berfungsi; jarum kembali ke nol dan tidak macet', 1],
        ['Selang tidak retak, aus atau bocor; warna sesuai (oksigen biru / hijau, asetilen merah) dan klem kencang', 1],
        ['Katup anti api balik (flashback arrestor) terpasang pada regulator dan / atau brander', 1],
        ['Brander (torch): katup, nosel dan sambungan bersih dan tidak bocor', 1],
        ['Uji kebocoran dengan air sabun pada semua sambungan: tidak ada gelembung', 1],
      ]),
      ...P('Area kerja', [
        ['Area kerja bebas bahan mudah terbakar; izin kerja panas tersedia', 1],
        ['APAR tersedia dan jarum tekanan di zona hijau', 1],
        ['APD lengkap: kacamata las / goggle, sarung tangan, apron, sepatu', 1],
        ['Troli / rak tabung dalam kondisi baik dan tabung tidak terhalang jalur kerja', 0],
      ]),
    ],
  },
  {
    key: 'travo-las',
    name: 'Travo Las (Transformator Las)',
    meter: '',
    ref: 'Permenaker 38/2016 (Pesawat Tenaga dan Produksi); SOP pekerjaan panas dan kelistrikan perusahaan; manual pabrikan',
    kw: 'travo las,trafo las,transformator las,travo,trafo',
    items: [
      ...OPERATOR_UMUM,
      ...P('Unit travo', [
        ['Body tidak retak, penutup lengkap, tidak ada bagian bertegangan yang terbuka', 1],
        ['Grounding body travo terpasang dan kencang', 1],
        ['Kabel input (kabel listrik masuk), steker dan stop kontak utuh, tidak terkelupas atau panas', 1],
        ['Terminal dan baut sambungan kencang', 0],
        ['Saklar dan pengatur arus berfungsi', 1],
        ['Kipas / ventilasi tidak tersumbat', 0],
        ['Tidak ada bau gosong, percikan atau panas berlebih', 1],
        ['MCB / ELCB pada panel sumber listrik berfungsi', 1],
      ]),
      ...P('Kabel dan perlengkapan', [
        ['Kabel las dan kabel massa: isolasi utuh dan sambungan kencang', 1],
        ['Pemegang elektroda dan klem massa baik, isolasi tidak retak', 1],
        ['Kabel tidak tergeletak di genangan air atau jalur lalu lintas', 1],
      ]),
      ...P('Area kerja', [
        ['Area las kering dan bebas bahan mudah terbakar; izin kerja panas tersedia', 1],
        ['APAR tersedia dan jarum tekanan di zona hijau', 1],
        ['APD las lengkap: helm las, sarung tangan, apron, sepatu', 1],
      ]),
    ],
  },
  {
    key: 'grinda-tangan',
    name: 'Grinda Tangan (Hand Grinder)',
    meter: '',
    ref: 'Permenaker 38/2016 (Pesawat Tenaga dan Produksi); SOP perkakas tangan perusahaan; manual pabrikan',
    kw: 'grinda,grinder,gerinda',
    items: [
      ...OPERATOR_UMUM,
      ...P('Mesin', [
        ['Pelindung (guard) batu terpasang kuat dan tidak diputar menghadap operator', 1],
        ['Gagang samping (side handle) terpasang dan kencang', 1],
        ['Kabel dan steker utuh, tidak terkelupas; bodi tidak retak', 1],
        ['Saklar bekerja dan kembali OFF saat dilepas (tombol tidak macet)', 1],
        ['Tidak ada getaran, suara atau percikan tidak wajar pada saat dicoba tanpa beban', 1],
        ['Ventilasi motor tidak tersumbat debu', 0],
      ]),
      ...P('Batu / disc', [
        ['Batu / disc sesuai jenis kerja, tidak retak, tidak gompal dan belum kedaluwarsa', 1],
        ['Kecepatan putar batu sama atau lebih tinggi dari putaran maksimum mesin', 1],
        ['Flange dan mur pengunci terpasang dan kencang', 1],
      ]),
      ...P('Area kerja', [
        ['Area kerja bebas bahan mudah terbakar; percikan tidak mengarah ke orang lain', 1],
        ['APD lengkap: face shield / kacamata, sarung tangan, pelindung telinga, masker', 1],
        ['Kabel ekstensi dan sumber listrik aman (tidak tergenang, ada ELCB)', 1],
      ]),
    ],
  },
  {
    key: 'cutting-wheel',
    name: 'Mesin Potong (Cutting Wheel)',
    meter: '',
    ref: 'Permenaker 38/2016 (Pesawat Tenaga dan Produksi); SOP perkakas perusahaan; manual pabrikan',
    kw: 'cutting wheel,cut off,cutoff,mesin potong',
    items: [
      ...OPERATOR_UMUM,
      ...P('Mesin', [
        ['Pelindung (guard) disc terpasang kuat dan tidak dilepas', 1],
        ['Landasan mesin stabil, baut dudukan kencang', 1],
        ['Klem / ragum penjepit benda kerja berfungsi', 1],
        ['Kabel dan steker utuh, tidak terkelupas; bodi tidak retak', 1],
        ['Saklar dan tuas bekerja, kembali OFF saat dilepas', 1],
        ['Tidak ada getaran atau suara tidak wajar pada saat dicoba tanpa beban', 1],
      ]),
      ...P('Cutting wheel', [
        ['Cutting wheel sesuai bahan yang dipotong dan ukuran mesin', 1],
        ['Cutting wheel tidak retak, gompal, basah atau kedaluwarsa', 1],
        ['Baut as dan flange terpasang dan kencang', 1],
      ]),
      ...P('Area kerja', [
        ['Area kerja bebas bahan mudah terbakar; percikan tidak mengarah ke orang lain', 1],
        ['APD lengkap: face shield / kacamata, sarung tangan, pelindung telinga, masker', 1],
        ['Sumber listrik aman (tidak tergenang, ada ELCB)', 1],
      ]),
    ],
  },
  {
    key: 'hydraulic-press',
    name: 'Hydraulic Press Filter',
    meter: '',
    ref: 'Permenaker 38/2016 (Pesawat Tenaga dan Produksi); SOP workshop perusahaan; manual pabrikan',
    kw: 'hydraulic press,press filter,filter press,hydraulic,hidrolik',
    items: [
      ...OPERATOR_UMUM,
      ...P('Sistem hidrolik', [
        ['Manometer berfungsi dan menunjukkan tekanan sesuai batas kerja', 1],
        ['Katup pengaman (relief valve) berfungsi, tidak diubah setelannya', 1],
        ['Selang dan fitting hidrolik tidak retak, menggelembung atau bocor', 1],
        ['Batang silinder (cylinder rod) tidak bergores atau bocor', 1],
        ['Level oli hidrolik cukup dan tidak berbusa', 0],
        ['Wadah penampung oli bekas filter tersedia dan tidak penuh', 0],
      ]),
      ...P('Pengaman mesin', [
        ['Tombol darurat (emergency stop) berfungsi', 1],
        ['Pelindung (guard) area press dan pintu pengaman terpasang; interlock berfungsi (bila ada)', 1],
        ['Pegangan / kontrol dua tangan atau tuas bekerja dan kembali ke netral', 1],
        ['Dudukan dan baut pondasi mesin kencang; unit tidak goyang saat bekerja', 1],
        ['Label kapasitas / tekanan maksimum terbaca', 0],
      ]),
      ...P('Kelistrikan dan area kerja', [
        ['Kabel dan panel listrik utuh, tertutup dan ber-grounding', 1],
        ['Lantai sekitar unit bersih, tidak licin oleh tumpahan oli', 1],
        ['APD lengkap: sarung tangan, kacamata, sepatu safety', 1],
      ]),
    ],
  },
];

export const P2H_BY_KEY = Object.fromEntries(P2H_TEMPLATES.map((t) => [t.key, t]));
export const p2hTemplate = (key) => P2H_BY_KEY[key] || null;

// Pilihan jawaban per poin: baik, rusak, atau tidak ada (N/A).
export const P2H_ANS = ['ok', 'bad', 'na'];

// Status unit dari jawaban: poin kritis rusak -> tidak layak; poin biasa rusak -> layak dengan catatan.
export function p2hStatus(items) {
  const bad = items.filter((x) => x.r === 'bad');
  if (bad.some((x) => x.k)) return 'tidak_layak';
  return bad.length ? 'catatan' : 'layak';
}

export const P2H_STATUS = {
  layak: { label: 'Layak operasi', cls: 'ok' },
  catatan: { label: 'Layak dengan catatan', cls: 'warn' },
  tidak_layak: { label: 'Tidak layak operasi', cls: 'bad' },
};

export const P2H_SHIFT = ['Shift 1', 'Shift 2'];

// Mencocokkan teks bebas (impor banyak unit) ke template: key, nama persis, lalu frasa kata kunci terpanjang.
export function matchP2hTemplate(text) {
  const s = String(text || '').trim().toLowerCase().replace(/\s+/g, ' ');
  if (!s) return null;
  if (P2H_BY_KEY[s]) return P2H_BY_KEY[s];
  const exact = P2H_TEMPLATES.find((t) => t.name.toLowerCase() === s);
  if (exact) return exact;
  let best = null;
  let bestLen = 0;
  for (const t of P2H_TEMPLATES) {
    for (const ph of t.kw.split(',')) {
      const p = ph.trim();
      if (p && s.includes(p) && p.length > bestLen) { best = t; bestLen = p.length; }
    }
  }
  return best;
}

// Kunci template yang namanya atau kata kuncinya memuat kata pencarian (untuk filter cari di admin).
export function p2hKeysForTerm(term) {
  const s = String(term || '').trim().toLowerCase();
  if (!s) return [];
  return P2H_TEMPLATES.filter((t) => t.name.toLowerCase().includes(s) || t.kw.split(',').some((p) => p.trim().includes(s))).map((t) => t.key);
}
