// Level content. Source: docs/riset/2026-12-12-dalil-level-chathpt.md (Tarjih, via ChatHPT).
// Do not invent or paraphrase religious text here. Meanings that are not quoted from the
// manuscript carry a "TODO cek ChatHPT" comment and must be checked by the owner before release.
// Qur'an text (Lv 5, Lv 7) is copied verbatim from Qur'an Kemenag (https://quran.kemenag.go.id, Mushaf Standar Indonesia).
import type { Level, LevelStep, Segment } from "./types";

// phonemes: Tilawa phoneme script (quran-transcript, Hafs) for the a0w model; see docs/riset/evaluasi-pengenal-suara.md.
// Qur'an text comes from @tilawa/core ref-v2 (quran-transcript 0.6.4); other dzikir are assembled from the same
// script's renderings of the same words in the Qur'an. Continuous (wasl) inside a phrase, waqf at the end and at commas.
const seg = (arabic: string, latin: string, phonemes: string): Segment => ({ arabic, latin, phonemes });

const TAHLIL_ARABIC =
  "لَا إِلَهَ إِلَّا اللهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ، وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ";
const TAHLIL_PHONEMES = "لَااااءِلَااهَءِللَللَااهُوَحدَهُلَااشَرِۦۦكَلَهلَهُلمُلكُوَلَهُلحَمدڇوَهُوَعَلَااكُللِشَيءِںںںقَدِۦۦر";
const TAHLIL_LATIN = "La ilaha illallah wahdahu la syarika lah, lahul mulku wa lahul hamd, wa huwa 'ala kulli syai'in qadir";
const TAHLIL_MEANING =
  "Tiada Tuhan selain Allah semata, tiada sekutu bagi-Nya. Milik-Nya kerajaan dan milik-Nya segala puji, dan Dia Mahakuasa atas segala sesuatu."; // TODO cek ChatHPT

const ISTIGHFAR: Pick<LevelStep, "arabic" | "latin" | "meaning" | "phonemes" | "minMsPerRep"> = {
  arabic: "أَسْتَغْفِرُ اللهَ",
  latin: "Astaghfirullah",
  meaning: "Aku mohon ampunan kepada Allah", // naskah
  phonemes: "ءَستَغفِرُللَااه",
  minMsPerRep: 500,
};

const GAME_ONLY_NOTE = (n: number) => `Hadits ini tidak menyebut jumlah tertentu. Angka ${n} hanya target di game ini.`;

/** Chapter names (PRD §5), shown on the level map and /tentang. */
export const CHAPTERS: Readonly<Record<Level["chapter"], string>> = {
  1: "Setelah salat",
  2: "Pagi & petang",
  3: "Harian",
  4: "Seratus kali sehari",
};

export const LEVELS: readonly Level[] = [
  {
    id: 1,
    chapter: 1,
    title: "Subhanallah",
    trial: true,
    timeHint: "after-salah",
    targetIsGameOnly: false,
    steps: [
      {
        id: "lv1-tasbih",
        arabic: "سُبْحَانَ اللهِ",
        latin: "Subhanallah",
        meaning: "Maha Suci Allah", // naskah
        repeat: 33,
        phonemes: "سُبڇحَاانَللَااه",
        minMsPerRep: 500,
      },
    ],
    funfact: {
      body: "Subhanallah adalah bagian dari rangkaian dzikir setelah salat. Dalam hadits Bukhari, rangkaian ini membuat pengamalnya mencapai kedudukan orang-orang terdahulu.",
      references: ["HR Muslim 597", "Fatwa 27/2016 (HR Bukhari)"],
    },
  },
  {
    id: 2,
    chapter: 1,
    title: "Alhamdulillah",
    trial: true,
    timeHint: "after-salah",
    targetIsGameOnly: false,
    steps: [
      {
        id: "lv2-tahmid",
        arabic: "الْحَمْدُ لِلَّهِ",
        latin: "Alhamdulillah",
        meaning: "Segala puji bagi Allah", // naskah
        repeat: 33,
        phonemes: "ءَلحَمدُلِللَااه",
        minMsPerRep: 500,
      },
    ],
    funfact: {
      body: "Alhamdulillah adalah bagian dari rangkaian dzikir setelah salat yang sama dengan Subhanallah.",
      references: ["HR Muslim 597"],
    },
  },
  {
    id: 3,
    chapter: 1,
    title: "Allahu akbar dan tahlil",
    trial: true,
    timeHint: "after-salah",
    targetIsGameOnly: false,
    steps: [
      {
        id: "lv3-takbir",
        arabic: "اللهُ أَكْبَرُ",
        latin: "Allahu akbar",
        meaning: "Allah Maha Besar", // naskah
        repeat: 33,
        phonemes: "ءَللَااهُءَكبَر",
        minMsPerRep: 500,
      },
      {
        id: "lv3-tahlil",
        arabic: TAHLIL_ARABIC,
        latin: TAHLIL_LATIN,
        meaning: TAHLIL_MEANING,
        repeat: 1,
        phonemes: TAHLIL_PHONEMES,
        minMsPerRep: 1500,
      },
    ],
    funfact: {
      body: "Siapa yang membaca rangkaian ini setelah salat dan menyempurnakannya dengan tahlil, dosanya diampuni walau sebanyak buih di laut.",
      references: ["HR Muslim & Ahmad", "HR Muslim 597", "Kitab Zikir Doa"],
    },
  },
  {
    id: 4,
    chapter: 1,
    title: "Istighfar dan Allahumma antas-salam",
    trial: false,
    timeHint: "after-salah",
    targetIsGameOnly: false,
    steps: [
      { id: "lv4-istighfar", ...ISTIGHFAR, repeat: 3 },
      {
        id: "lv4-antas-salam",
        arabic: "اللَّهُمَّ أَنْتَ السَّلَامُ وَمِنْكَ السَّلَامُ تَبَارَكْتَ يَا ذَا الْجَلَالِ وَالْإِكْرَامِ",
        latin: "Allahumma antas-salam wa minkas-salam, tabarakta ya dzal jalali wal ikram",
        meaning:
          "Ya Allah, Engkaulah As-Salam dan dari-Mu kesejahteraan. Maha Berkah Engkau, wahai Pemilik keagungan dan kemuliaan.", // TODO cek ChatHPT
        repeat: 1,
        phonemes: "ءَللَااهُممممَءَںںںتَسسَلَاامُوَمِںںںكَسسَلَاامُتَبَاارَكتَيَااذَلجَلَاالِوَلءِكرَاام",
        minMsPerRep: 1500,
      },
    ],
    funfact: {
      body: "Ini bacaan pertama Nabi setelah salam. Naskah tidak menyebut faedah khusus untuk bacaan ini.",
      references: ["HR Muslim 591", "Tirmidzi: hasan sahih", "QS al-Muzzammil 20"],
    },
  },
  {
    id: 5,
    chapter: 1,
    title: "Ayat Kursi",
    trial: false,
    timeHint: "after-salah",
    targetIsGameOnly: false,
    steps: [
      {
        id: "lv5-ayat-kursi",
        arabic: "اَللّٰهُ لَآ اِلٰهَ اِلَّا هُوَۚ اَلْحَيُّ الْقَيُّوْمُ ەۚ لَا تَأْخُذُهٗ سِنَةٌ وَّلَا نَوْمٌۗ لَهٗ مَا فِى السَّمٰوٰتِ وَمَا فِى الْاَرْضِۗ مَنْ ذَا الَّذِيْ يَشْفَعُ عِنْدَهٗٓ اِلَّا بِاِذْنِهٖۗ يَعْلَمُ مَا بَيْنَ اَيْدِيْهِمْ وَمَا خَلْفَهُمْۚ وَلَا يُحِيْطُوْنَ بِشَيْءٍ مِّنْ عِلْمِهٖٓ اِلَّا بِمَا شَاۤءَۚ وَسِعَ كُرْسِيُّهُ السَّمٰوٰتِ وَالْاَرْضَۚ وَلَا يَـُٔوْدُهٗ حِفْظُهُمَاۚ وَهُوَ الْعَلِيُّ الْعَظِيْمُ",
        latin: "Allāhu lā ilāha illā huw(a) al-ḥayyul-qayyūm(u) lā ta'khużuhū sinatuw wa lā naum(un) lahū mā fis-samāwāti wa mā fil-arḍ(i) man żal-lażī yasyfa‘u ‘indahū illā bi'iżnih(ī) ya‘lamu mā baina aidīhim wa mā khalfahum wa lā yuḥīṭūna bisyai'im min ‘ilmihī illā bimā syā'(a) wasi‘a kursiyyuhus-samāwāti wal-arḍ(a) wa lā ya'ūduhū ḥifẓuhumā wa huwal-‘aliyyul-‘aẓīm(u).",
        meaning: "Allah, tidak ada tuhan selain Dia, Yang Maha Hidup lagi terus-menerus mengurus (makhluk-Nya). Dia tidak dilanda oleh kantuk dan tidak (pula) oleh tidur. Milik-Nyalah apa yang ada di langit dan apa yang ada di bumi. Tidak ada yang dapat memberi syafaat di sisi-Nya tanpa izin-Nya. Dia mengetahui apa yang ada di hadapan mereka dan apa yang ada di belakang mereka. Mereka tidak mengetahui sesuatu apa pun dari ilmu-Nya, kecuali apa yang Dia kehendaki. Kursi-Nya (ilmu dan kekuasaan-Nya) meliputi langit dan bumi. Dia tidak merasa berat memelihara keduanya. Dialah yang Maha Tinggi lagi Maha Agung.",
        repeat: 1,
        segments: [
          seg("اَللّٰهُ لَآ اِلٰهَ اِلَّا هُوَۚ", "Allāhu lā ilāha illā huw(a)", "ءَللَااهُلَااااءِلَااهَءِللَااهُۥۥ"),
          seg("اَلْحَيُّ الْقَيُّوْمُ ەۚ", "al-ḥayyul-qayyūm(u)", "ءَلحَييُلقَييُۥۥم"),
          seg("لَا تَأْخُذُهٗ سِنَةٌ وَّلَا نَوْمٌۗ", "lā ta'khużuhū sinatuw wa lā naum(un)", "لَااتَءخُذُهُۥۥسِنَتُوووَلَاانَوم"),
          seg("لَهٗ مَا فِى السَّمٰوٰتِ وَمَا فِى الْاَرْضِۗ", "lahū mā fis-samāwāti wa mā fil-arḍ(i)", "لَهُۥۥمَاافِسسَمَااوَااتِوَمَاافِلءَرض"),
          seg("مَنْ ذَا الَّذِيْ يَشْفَعُ عِنْدَهٗٓ اِلَّا بِاِذْنِهٖۗ", "man żal-lażī yasyfa‘u ‘indahū illā bi'iżnih(ī)", "مَںںںذَللَذِۦۦيَشفَعُعِںںںدَهُۥۥۥۥءِللَاابِءِذنِه"),
          seg("يَعْلَمُ مَا بَيْنَ اَيْدِيْهِمْ وَمَا خَلْفَهُمْۚ", "ya‘lamu mā baina aidīhim wa mā khalfahum", "يَعلَمُمَاابَينَءَيدِۦۦهِموَمَااخَلفَهُم"),
          seg("وَلَا يُحِيْطُوْنَ بِشَيْءٍ مِّنْ عِلْمِهٖٓ اِلَّا بِمَا شَاۤءَۚ", "wa lā yuḥīṭūna bisyai'im min ‘ilmihī illā bimā syā'(a)", "وَلَاايُحِۦۦطُۥۥنَبِشَيءِممممِنعِلمِهِۦۦۦۦءِللَاابِمَااشَااااء"),
          seg("وَسِعَ كُرْسِيُّهُ السَّمٰوٰتِ وَالْاَرْضَۚ", "wasi‘a kursiyyuhus-samāwāti wal-arḍ(a)", "وَسِعَكُرسِييُهُسسَمَااوَااتِوَلءَرض"),
          seg("وَلَا يَـُٔوْدُهٗ حِفْظُهُمَاۚ", "wa lā ya'ūduhū ḥifẓuhumā", "وَلَاايَءُۥۥدُهُۥۥحِفظُهُمَاا"),
          seg("وَهُوَ الْعَلِيُّ الْعَظِيْمُ", "wa huwal-‘aliyyul-‘aẓīm(u).", "وَهُوَلعَلِييُلعَظِۦۦم"),
        ],
        minMsPerRep: 1500,
      },
    ],
    funfact: {
      body: "Siapa yang membaca Ayat Kursi, ia berada dalam perlindungan Allah hingga salat berikutnya.",
      references: ["Thabarani, al-Mu'jam al-Kabir 2733", "Kitab Zikir Doa"],
    },
  },
  {
    id: 6,
    chapter: 1,
    title: "Doa Nabi kepada Mu'adz",
    trial: false,
    timeHint: "after-salah",
    targetIsGameOnly: false,
    steps: [
      {
        id: "lv6-doa-muadz",
        arabic: "اللَّهُمَّ أَعِنِّي عَلَى ذِكْرِكَ وَشُكْرِكَ وَحُسْنِ عِبَادَتِكَ",
        latin: "Allahumma a'inni 'ala dzikrika wa syukrika wa husni 'ibadatik",
        meaning: "Ya Allah, bantulah aku untuk berdzikir kepada-Mu, bersyukur kepada-Mu, dan beribadah kepada-Mu dengan baik.", // TODO cek ChatHPT
        repeat: 1,
        segments: [
          seg("اللَّهُمَّ أَعِنِّي عَلَى ذِكْرِكَ", "Allahumma a'inni 'ala dzikrika", "ءَللَااهُممممَءَعِننننِۦۦعَلَااذِكرِك"),
          seg("وَشُكْرِكَ", "wa syukrika", "وَشُكرِك"),
          seg("وَحُسْنِ عِبَادَتِكَ", "wa husni 'ibadatik", "وَحُسنِعِبَاادَتِك"),
        ],
        minMsPerRep: 1500,
      },
    ],
    funfact: {
      body: "Nabi berpesan kepada Mu'adz agar doa ini jangan ditinggalkan setiap selesai salat.",
      references: ["HR Abu Dawud", "HR an-Nasa'i", "HR Ahmad", "HR al-Hakim"],
    },
  },
  {
    id: 7,
    chapter: 1,
    title: "Al-Mu'awwidzat",
    trial: false,
    timeHint: "after-salah",
    targetIsGameOnly: false,
    steps: [
      {
        id: "lv7-ikhlas",
        arabic: "قُلْ هُوَ اللّٰهُ اَحَدٌۚ اَللّٰهُ الصَّمَدُۚ لَمْ يَلِدْ وَلَمْ يُوْلَدْۙ وَلَمْ يَكُنْ لَّهٗ كُفُوًا اَحَدٌ ࣖ",
        latin: "Qul huwallāhu aḥad(un). Allāhuṣ-ṣamad(u). Lam yalid wa lam yūlad. Wa lam yakul lahū kufuwan aḥad(un).",
        meaning: "Katakanlah (Nabi Muhammad), “Dialah Allah Yang Maha Esa. Allah tempat meminta segala sesuatu. Dia tidak beranak dan tidak pula diperanakkan serta tidak ada sesuatu pun yang setara dengan-Nya.”",
        repeat: 1,
        segments: [
          seg("قُلْ هُوَ اللّٰهُ اَحَدٌۚ", "Qul huwallāhu aḥad(un).", "قُلهُوَللَااهُءَحَدڇ"),
          seg("اَللّٰهُ الصَّمَدُۚ", "Allāhuṣ-ṣamad(u).", "ءَللَااهُصصَمَدڇ"),
          seg("لَمْ يَلِدْ وَلَمْ يُوْلَدْۙ", "Lam yalid wa lam yūlad.", "لَميَلِدڇوَلَميُۥۥلَدڇ"),
          seg("وَلَمْ يَكُنْ لَّهٗ كُفُوًا اَحَدٌ ࣖ", "Wa lam yakul lahū kufuwan aḥad(un).", "وَلَميَكُللَهُۥۥكُفُوَنءَحَدڇ"),
        ],
        minMsPerRep: 1500,
      },
      {
        id: "lv7-falaq",
        arabic: "قُلْ اَعُوْذُ بِرَبِّ الْفَلَقِۙ مِنْ شَرِّ مَا خَلَقَۙ وَمِنْ شَرِّ غَاسِقٍ اِذَا وَقَبَۙ وَمِنْ شَرِّ النَّفّٰثٰتِ فِى الْعُقَدِۙ وَمِنْ شَرِّ حَاسِدٍ اِذَا حَسَدَ ࣖ",
        latin: "Qul a‘ūżu birabbil-falaq(i). Min syarri mā khalaq(a). Wa min syarri gāsiqin iżā waqab(a). Wa min syarrin-naffāṡāti fil-‘uqad(i). Wa min syarri ḥāsidin iżā ḥasad(a).",
        meaning: "Katakanlah (Nabi Muhammad), “Aku berlindung kepada Tuhan yang (menjaga) fajar (subuh) dari kejahatan (makhluk yang) Dia ciptakan, dari kejahatan malam apabila telah gelap gulita, dari kejahatan perempuan-perempuan (penyihir) yang meniup pada buhul-buhul (talinya), dan dari kejahatan orang yang dengki apabila dia dengki.”",
        repeat: 1,
        segments: [
          seg("قُلْ اَعُوْذُ بِرَبِّ الْفَلَقِۙ", "Qul a‘ūżu birabbil-falaq(i).", "قُلءَعُۥۥذُبِرَببِلفَلَقڇ"),
          seg("مِنْ شَرِّ مَا خَلَقَۙ", "Min syarri mā khalaq(a).", "مِںںںشَررِمَااخَلَقڇ"),
          seg("وَمِنْ شَرِّ غَاسِقٍ اِذَا وَقَبَۙ", "Wa min syarri gāsiqin iżā waqab(a).", "وَمِںںںشَررِغَااسِقِنءِذَااوَقَبڇ"),
          seg("وَمِنْ شَرِّ النَّفّٰثٰتِ فِى الْعُقَدِۙ", "Wa min syarrin-naffāṡāti fil-‘uqad(i).", "وَمِںںںشَررِننننَففَااثَااتِفِلعُقَدڇ"),
          seg("وَمِنْ شَرِّ حَاسِدٍ اِذَا حَسَدَ ࣖ", "Wa min syarri ḥāsidin iżā ḥasad(a).", "وَمِںںںشَررِحَااسِدِنءِذَااحَسَدڇ"),
        ],
        minMsPerRep: 1500,
      },
      {
        id: "lv7-nas",
        arabic: "قُلْ اَعُوْذُ بِرَبِّ النَّاسِۙ مَلِكِ النَّاسِۙ اِلٰهِ النَّاسِۙ مِنْ شَرِّ الْوَسْوَاسِ ەۙ الْخَنَّاسِۖ الَّذِيْ يُوَسْوِسُ فِيْ صُدُوْرِ النَّاسِۙ مِنَ الْجِنَّةِ وَالنَّاسِ ࣖ",
        latin: "Qul a‘ūżu birabbin-nās(i). Malikin-nās(i). Ilāhin-nās(i). Min syarril-waswāsil-khannās(i). Allażī yuwaswisu fī ṣudūrin-nās(i). Minal jinnati wan-nās(i).",
        meaning: "Katakanlah (Nabi Muhammad), “Aku berlindung kepada Tuhan manusia, raja manusia, sembahan manusia dari kejahatan (setan) pembisik yang bersembunyi yang membisikkan (kejahatan) ke dalam dada manusia, dari (golongan) jin dan manusia.”",
        repeat: 1,
        segments: [
          seg("قُلْ اَعُوْذُ بِرَبِّ النَّاسِۙ", "Qul a‘ūżu birabbin-nās(i).", "قُلءَعُۥۥذُبِرَببِننننَااس"),
          seg("مَلِكِ النَّاسِۙ", "Malikin-nās(i).", "مَلِكِننننَااس"),
          seg("اِلٰهِ النَّاسِۙ", "Ilāhin-nās(i).", "ءِلَااهِننننَااس"),
          seg("مِنْ شَرِّ الْوَسْوَاسِ ەۙ الْخَنَّاسِۖ", "Min syarril-waswāsil-khannās(i).", "مِںںںشَررِلوَسوَااسِلخَننننَااس"),
          seg("الَّذِيْ يُوَسْوِسُ فِيْ صُدُوْرِ النَّاسِۙ", "Allażī yuwaswisu fī ṣudūrin-nās(i).", "ءَللَذِۦۦيُوَسوِسُفِۦۦصُدُۥۥرِننننَااس"),
          seg("مِنَ الْجِنَّةِ وَالنَّاسِ ࣖ", "Minal jinnati wan-nās(i).", "مِنَلجِننننَتِوَننننَااس"),
        ],
        minMsPerRep: 1500,
      },
    ],
    funfact: {
      body: "Al-Mu'awwidzat (al-Ikhlas, al-Falaq, an-Nas) adalah perlindungan dari 'ain dan setan.",
      references: ["Kitab Zikir Doa", "TJA 2025 Ed. 09", "HR Ibnu Majah 3511"],
    },
  },
  {
    id: 8,
    chapter: 2,
    title: "La ilaha illallah wahdahu (Subuh dan Maghrib)",
    trial: false,
    timeHint: "after-subuh",
    targetIsGameOnly: false,
    steps: [
      {
        id: "lv8-tahlil-khair",
        arabic:
          "لَا إِلَهَ إِلَّا اللهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ، بِيَدِهِ الْخَيْرُ يُحْيِي وَيُمِيتُ، وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ",
        latin:
          "La ilaha illallah wahdahu la syarika lah, lahul mulku wa lahul hamd, biyadihil khair, yuhyi wa yumit, wa huwa 'ala kulli syai'in qadir",
        meaning:
          "Tiada Tuhan selain Allah semata, tiada sekutu bagi-Nya. Milik-Nya kerajaan dan milik-Nya segala puji, di tangan-Nya kebaikan, Dia menghidupkan dan mematikan, dan Dia Mahakuasa atas segala sesuatu.", // TODO cek ChatHPT
        repeat: 10,
        phonemes: "لَااااءِلَااهَءِللَللَااهُوَحدَهُلَااشَرِۦۦكَلَهلَهُلمُلكُوَلَهُلحَمدڇبِيَدِهِلخَيريُحيِۦۦوَيُمِۦۦتوَهُوَعَلَااكُللِشَيءِںںںقَدِۦۦر",
        minMsPerRep: 1500,
      },
    ],
    funfact: {
      body: "Untuk tiap ucapan: dicatat 10 kebaikan, dihapus 10 keburukan, dinaikkan 10 derajat, dan menjadi pelindung dari setan. Dibaca setelah Subuh atau Maghrib.",
      references: ["HR Ahmad", "Kitab Zikir Doa"],
    },
  },
  {
    id: 9,
    chapter: 2,
    title: "Allahumma ajirni minan nar (Subuh)",
    trial: false,
    timeHint: "after-subuh",
    targetIsGameOnly: false,
    steps: [
      {
        id: "lv9-ajirni",
        arabic: "اللَّهُمَّ أَجِرْنِي مِنَ النَّارِ",
        latin: "Allahumma ajirni minan nar",
        meaning: "Ya Allah, lindungilah aku dari neraka.", // TODO cek ChatHPT
        repeat: 7,
        phonemes: "ءَللَااهُممممَءَجِرنِۦۦمِنَننننَاار",
        minMsPerRep: 900,
      },
    ],
    funfact: {
      body: "Dibaca setelah Subuh. Bila ia wafat pada hari itu, ia dilindungi dari neraka.",
      references: ["HR Ahmad", "Kitab Zikir Doa"],
    },
  },
  {
    id: 10,
    chapter: 2,
    title: "Doa surga dan perlindungan dari neraka (Maghrib)",
    trial: false,
    timeHint: "after-maghrib",
    targetIsGameOnly: false,
    steps: [
      {
        id: "lv10-jannah-nar",
        arabic: "اللَّهُمَّ إِنِّي أَسْأَلُكَ الْجَنَّةَ، اللَّهُمَّ أَجِرْنِي مِنَ النَّارِ",
        latin: "Allahumma inni as'alukal jannah, allahumma ajirni minan nar",
        meaning: "Ya Allah, aku memohon surga kepada-Mu. Ya Allah, lindungilah aku dari neraka.", // TODO cek ChatHPT
        repeat: 7,
        phonemes: "ءَللَااهُممممَءِننننِۦۦۦۦءَسءَلُكَلجَننننَهءَللَااهُممممَءَجِرنِۦۦمِنَننننَاار",
        minMsPerRep: 1500,
      },
    ],
    funfact: {
      body: "Dibaca setelah Maghrib. Bila ia wafat pada malam itu, ia dilindungi dari neraka.",
      references: ["HR Ahmad", "Kitab Zikir Doa"],
    },
  },
  {
    id: 11,
    chapter: 2,
    title: "Bismillahilladzi la yadhurru (pagi dan petang)",
    trial: false,
    timeHint: "morning-evening",
    targetIsGameOnly: false,
    steps: [
      {
        id: "lv11-bismillahilladzi",
        arabic: "بِسْمِ اللهِ الَّذِي لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الْأَرْضِ وَلَا فِي السَّمَاءِ وَهُوَ السَّمِيعُ الْعَلِيمُ",
        latin: "Bismillahilladzi la yadhurru ma'asmihi syai'un fil ardhi wa la fis sama'i wa huwas sami'ul 'alim",
        meaning:
          "Dengan menyebut nama Allah yang tidaklah sesuatu yang ada di bumi dan di langit akan celaka dengan nama-Nya, dan Dia Maha Mendengar lagi Maha Mengetahui", // naskah, TJA 2025 Ed. 09
        repeat: 3,
        phonemes: "بِسمِللَااهِللَذِۦۦلَاايَضُررُمَعَسمِهِشَيءُںںںفِلءَرضِوَلَاافِسسَمَااااءِوَهُوَسسَمِۦۦعُلعَلِۦۦم",
        minMsPerRep: 1500,
      },
    ],
    funfact: {
      body: "Siapa yang membacanya pagi dan petang, tidak akan tertimpa musibah mendadak hingga pagi atau sore berikutnya.",
      references: ["HR Abu Dawud", "HR Ibnu Majah 3869", "Kitab Zikir Doa"],
    },
  },
  {
    id: 12,
    chapter: 2,
    title: "Sayyidul istighfar",
    trial: false,
    timeHint: "morning-evening",
    targetIsGameOnly: false,
    steps: [
      {
        id: "lv12-sayyidul-istighfar",
        arabic:
          "اَللَّهُمَّ أَنْتَ رَبِّي لَا إِلَهَ إِلَّا أَنْتَ خَلَقْتَنِي وَأَنَا عَبْدُكَ وَأَنَا عَلَى عَهْدِكَ وَوَعْدِكَ مَا اسْتَطَعْتُ أَعُوذُ بِكَ مِنْ شَرِّ مَا صَنَعْتُ أَبُوءُ لَكَ بِنِعْمَتِكَ عَلَيَّ وَأَبُوْءُ لَكَ بِذَنْبِي فَاغْفِرْ لِي فَإِنَّهُ لَا يَغْفِرُ الذُّنُوبَ إِلَّا أَنْتَ",
        latin:
          "Allahumma anta rabbi la ilaha illa anta, khalaqtani wa ana 'abduka, wa ana 'ala 'ahdika wa wa'dika masta-tha'tu, a'udzu bika min syarri ma shana'tu, abu'u laka bi ni'matika 'alayya, wa abu'u laka bidzanbi, faghfir li, fa innahu la yaghfirudz dzunuba illa anta",
        meaning:
          "Ya Allah, Engkau Tuhanku, tiada Tuhan selain Engkau. Engkau menciptakanku dan aku hamba-Mu. Aku berada di atas perjanjian dan janji-Mu semampuku. Aku berlindung kepada-Mu dari keburukan apa yang aku perbuat. Aku mengakui nikmat-Mu atasku dan aku mengakui dosaku. Maka ampunilah aku, karena tiada yang mengampuni dosa-dosa kecuali Engkau.", // TODO cek ChatHPT
        repeat: 1,
        segments: [
          seg("اَللَّهُمَّ أَنْتَ رَبِّي لَا إِلَهَ إِلَّا أَنْتَ", "Allahumma anta rabbi la ilaha illa anta", "ءَللَااهُممممَءَںںںتَرَببِۦۦلَااااءِلَااهَءِللَااااءَںںںت"),
          seg("خَلَقْتَنِي وَأَنَا عَبْدُكَ", "khalaqtani wa ana 'abduka", "خَلَقڇتَنِۦۦوَءَنَعَبڇدُك"),
          seg("وَأَنَا عَلَى عَهْدِكَ وَوَعْدِكَ مَا اسْتَطَعْتُ", "wa ana 'ala 'ahdika wa wa'dika masta-tha'tu", "وَءَنَعَلَااعَهدِكَوَوَعدِكَمَستَطَعت"),
          seg("أَعُوذُ بِكَ مِنْ شَرِّ مَا صَنَعْتُ", "a'udzu bika min syarri ma shana'tu", "ءَعُۥۥذُبِكَمِںںںشَررِمَااصَنَعت"),
          seg("أَبُوءُ لَكَ بِنِعْمَتِكَ عَلَيَّ", "abu'u laka bi ni'matika 'alayya", "ءَبُۥۥۥۥءُلَكَبِنِعمَتِكَعَلَيي"),
          seg("وَأَبُوْءُ لَكَ بِذَنْبِي", "wa abu'u laka bidzanbi", "وَءَبُۥۥۥۥءُلَكَبِذَ۾۾۾بِۦۦ"),
          seg("فَاغْفِرْ لِي", "faghfir li", "فَغفِرلِۦۦ"),
          seg("فَإِنَّهُ لَا يَغْفِرُ الذُّنُوبَ إِلَّا أَنْتَ", "fa innahu la yaghfirudz dzunuba illa anta", "فَءِننننَهُلَاايَغفِرُذذُنُۥۥبَءِللَااااءَںںںت"),
        ],
        minMsPerRep: 1500,
      },
    ],
    funfact: {
      body: "Sayyidul istighfar adalah seutama-utama istighfar.",
      references: ["HR Bukhari (Syaddad bin Aus)", "Kitab Zikir Doa"],
    },
  },
  {
    id: 13,
    chapter: 3,
    title: "La hawla wa la quwwata illa billah",
    trial: false,
    timeHint: "daily",
    targetIsGameOnly: true,
    steps: [
      {
        id: "lv13-hauqalah",
        arabic: "لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ",
        latin: "La hawla wa la quwwata illa billah",
        meaning: "Tiada daya dan upaya selain dengan Allah", // naskah
        repeat: 33,
        phonemes: "لَااحَولَوَلَااقُووَتَءِللَاابِللَااه",
        minMsPerRep: 900,
      },
    ],
    funfact: {
      body: "Hauqalah adalah harta terpendam dari harta-harta surga.",
      references: ["HR Bukhari", "HR Abu Dawud", "HR Ahmad", "Kitab Zikir Doa"],
      note: GAME_ONLY_NOTE(33),
    },
  },
  {
    id: 14,
    chapter: 3,
    title: "La ilaha illallah",
    trial: false,
    timeHint: "daily",
    targetIsGameOnly: true,
    steps: [
      {
        id: "lv14-tahlil",
        arabic: "لَا إِلَهَ إِلَّا اللَّهُ",
        latin: "La ilaha illallah",
        meaning: "Tiada Tuhan selain Allah", // TODO cek ChatHPT
        repeat: 33,
        phonemes: "لَااااءِلَااهَءِللَللَااه",
        minMsPerRep: 900,
      },
    ],
    funfact: {
      body: "La ilaha illallah adalah dzikir paling utama.",
      references: ["HR an-Nasa'i", "HR Ibnu Majah", "HR al-Hakim (sahih isnad)", "Fatwa 64/1998"],
      note: GAME_ONLY_NOTE(33),
    },
  },
  {
    id: 15,
    chapter: 3,
    title: "Empat kalimat thayyibah",
    trial: false,
    timeHint: "daily",
    targetIsGameOnly: true,
    steps: [
      {
        id: "lv15-empat-kalimat",
        arabic: "سُبْحَانَ اللهِ وَالْحَمْدُ لِلَّهِ وَلَا إِلَهَ إِلَّا اللهُ وَاللهُ أَكْبَرُ",
        latin: "Subhanallah walhamdulillah wa la ilaha illallah wallahu akbar",
        meaning:
          "Maha Suci Allah dan segala puji hanya bagi Allah, dan tiada Tuhan yang pantas disembah kecuali Allah, dan Allah adalah Maha Besar", // naskah
        repeat: 33,
        phonemes: "سُبڇحَاانَللَااهِوَلحَمدُلِللَااهِوَلَااااءِلَااهَءِللَللَااهُوَللَااهُءَكبَر",
        minMsPerRep: 1500,
      },
    ],
    funfact: {
      body: "Kalimat-kalimat ini lebih aku cintai daripada terbit matahari, sabda Nabi.",
      references: ["HR Muslim 32/2695", "Fatwa 30/2003"],
      note: GAME_ONLY_NOTE(33),
    },
  },
  {
    id: 16,
    chapter: 3,
    title: "Subhanallahi 'adada ma khalaqa",
    trial: false,
    timeHint: "daily",
    targetIsGameOnly: true,
    steps: [
      {
        id: "lv16-adada",
        arabic: "سُبْحَانَ اللهِ عَدَدَ مَا خَلَقَ مِنْ شَيْءٍ",
        latin: "Subhanallahi 'adada ma khalaqa min syai'",
        meaning: "Mahasuci Allah sebanyak bilangan apa yang Dia ciptakan dari sesuatu", // usulan ChatHPT, bukan kutipan naskah; TODO cek ChatHPT
        repeat: 33,
        phonemes: "سُبڇحَاانَللَااهِعَدَدَمَااخَلَقَمِںںںشَيء",
        minMsPerRep: 1500,
      },
    ],
    funfact: {
      body: "Dzikir ini diajarkan Nabi kepada Shafiyyah yang sedang bertasbih dengan biji kurma.",
      references: ["HR al-Hakim (sahih sanad)", "Fatwa 27/2016"],
      note: GAME_ONLY_NOTE(33),
    },
  },
  {
    id: 17,
    chapter: 3,
    title: "Shalawat",
    trial: false,
    timeHint: "daily",
    targetIsGameOnly: true,
    steps: [
      {
        id: "lv17-shalawat",
        arabic: "اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ",
        latin: "Allahumma shalli 'ala Muhammad",
        meaning: "Ya Allah, limpahkanlah shalawat kepada Muhammad.", // TODO cek ChatHPT
        repeat: 10,
        phonemes: "ءَللَااهُممممَصَللِعَلَاامُحَممممَدڇ",
        minMsPerRep: 900,
      },
    ],
    funfact: {
      body: "Satu shalawat dibalas Allah sepuluh kali.",
      references: ["HR Muslim", "Fatwa 01/2023", "HPT Jilid 1"],
      note: GAME_ONLY_NOTE(10),
    },
  },
  {
    id: 18,
    chapter: 4,
    title: "Astaghfirullah 100",
    trial: false,
    timeHint: "daily",
    targetIsGameOnly: false,
    steps: [{ id: "lv18-istighfar", ...ISTIGHFAR, repeat: 100 }],
    funfact: {
      body: "Nabi beristighfar 100 kali setiap hari.",
      references: ["HR Muslim (al-Agharr al-Muzani)", "Fatwa 34/2016"],
    },
  },
  {
    id: 19,
    chapter: 4,
    title: "Subhanallahi wa bihamdihi",
    trial: false,
    timeHint: "daily",
    targetIsGameOnly: false,
    steps: [
      {
        id: "lv19-tasbih-tahmid",
        arabic: "سُبْحَانَ اللهِ وَبِحَمْدِهِ",
        latin: "Subhanallahi wa bihamdihi",
        meaning: "Allah Maha Suci dan Maha Terpuji", // naskah
        repeat: 100,
        phonemes: "سُبڇحَاانَللَااهِوَبِحَمدِه",
        minMsPerRep: 900,
      },
    ],
    funfact: {
      body: "Kesalahan-kesalahannya dihapus walau seperti buih air mendidih.",
      references: ["HR Muslim 28/2691", "Fatwa 30/2003"],
    },
  },
  {
    id: 20,
    chapter: 4,
    title: "La ilaha illallah wahdahu la syarika lah",
    trial: false,
    timeHint: "daily",
    targetIsGameOnly: false,
    steps: [
      {
        id: "lv20-tahlil-100",
        arabic: TAHLIL_ARABIC,
        latin: TAHLIL_LATIN,
        meaning: TAHLIL_MEANING,
        repeat: 100,
        phonemes: TAHLIL_PHONEMES,
        minMsPerRep: 1500,
      },
    ],
    funfact: {
      body: "Setara memerdekakan 10 budak, dicatat 100 kebaikan, dihapus 100 keburukan, dan menjadi perisai dari setan hingga petang.",
      references: ["HR Muslim 28/2691", "Fatwa 30/2003"],
    },
  },
];

export function getLevel(id: number): Level | undefined {
  return LEVELS.find((l) => l.id === id);
}

/** Total readings: sum of `repeat`; a segmented step counts one reading per segment. */
export function levelTotalReadings(level: Level): number {
  return level.steps.reduce((sum, s) => sum + (s.segments ? s.segments.length : s.repeat), 0);
}
