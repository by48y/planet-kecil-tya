import { PLANET_THEMES } from '../world/planetThemes.js';

const STORAGE_KEY = 'planet_kecil_tya_memory_v1';

function loadMemory() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore storage restriction
  }
  return null;
}

function saveMemory(mem) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(mem));
  } catch {
    // ignore storage restriction
  }
}

function pickFresh(arr, lastUsedSet) {
  const candidates = arr.filter((item) => !lastUsedSet.has(item));
  const pool = candidates.length > 0 ? candidates : arr;
  const chosen = pool[Math.floor(Math.random() * pool.length)];
  lastUsedSet.add(chosen);
  if (lastUsedSet.size > 12) {
    const first = lastUsedSet.values().next().value;
    lastUsedSet.delete(first);
  }
  return chosen;
}

/**
 * Tya's Indonesian AI Brain & Episodic Memory.
 * Understands natural commands, spatial instructions ("dekat kolam"),
 * planet travel, weather/time changes, emotional conversation, and remembers history.
 * Optionally uses env-configured Gemini API in dev if present, never exposing keys in code.
 */
export function createTyaBrain() {
  const saved = loadMemory();
  const invalidNames = new Set(['siapa', 'apa', 'kamu', 'aku', 'saya', 'tya', 'dong', 'nih', 'ya', 'kan', 'lupa']);
  const initialName =
    saved?.userName && !invalidNames.has(saved.userName.toLowerCase()) ? saved.userName : '';

  const memory = {
    tyaName: 'Tya',
    userName: initialName,
    currentPlanet: saved?.currentPlanet || 'taman',
    timeOfDay: 'siang',
    weather: 'cerah',
    flowersPlanted: saved?.flowersPlanted || 0,
    treesPlanted: saved?.treesPlanted || 0,
    timesWatered: saved?.timesWatered || 0,
    timesFed: saved?.timesFed || 0,
    timesPlayed: saved?.timesPlayed || 0,
    timesPetted: saved?.timesPetted || 0,
    affection: saved?.affection || 78,
    lastPlantedSummary: saved?.lastPlantedSummary || '',
    customPlantsByPlanet:
      saved?.customPlantsByPlanet && typeof saved.customPlantsByPlanet === 'object'
        ? saved.customPlantsByPlanet
        : {},
    history: Array.isArray(saved?.history) ? saved.history.slice(-10) : [],
  };

  const recentPhrases = new Set();

  function persist() {
    saveMemory({
      userName: memory.userName,
      currentPlanet: memory.currentPlanet,
      flowersPlanted: memory.flowersPlanted,
      treesPlanted: memory.treesPlanted,
      timesWatered: memory.timesWatered,
      timesFed: memory.timesFed,
      timesPlayed: memory.timesPlayed,
      timesPetted: memory.timesPetted,
      affection: memory.affection,
      lastPlantedSummary: memory.lastPlantedSummary,
      customPlantsByPlanet: memory.customPlantsByPlanet,
      history: memory.history.slice(-10),
    });
  }

  function callName() {
    return memory.userName ? `Kak ${memory.userName}` : 'kamu';
  }

  function recordEvent(kind, detail = '') {
    if (kind === 'flower') {
      memory.flowersPlanted++;
      memory.affection = Math.min(100, memory.affection + 3);
      memory.lastPlantedSummary = detail === 'nearPond' ? 'bunga cantik di tepi kolam' : 'bunga manis di taman';
    } else if (kind === 'tree') {
      memory.treesPlanted++;
      memory.affection = Math.min(100, memory.affection + 4);
      memory.lastPlantedSummary = detail === 'nearPond' ? 'pohon rindang dekat kolam' : 'pohon baru di bukit';
    } else if (kind === 'water') {
      memory.timesWatered++;
      memory.affection = Math.min(100, memory.affection + 2);
    } else if (kind === 'eat') {
      memory.timesFed++;
      memory.affection = Math.min(100, memory.affection + 4);
    } else if (kind === 'play') {
      memory.timesPlayed++;
      memory.affection = Math.min(100, memory.affection + 4);
    } else if (kind === 'pet') {
      memory.timesPetted++;
      memory.affection = Math.min(100, memory.affection + 5);
    } else if (kind === 'planet') {
      memory.currentPlanet = detail;
    } else if (kind === 'time') {
      memory.timeOfDay = detail;
    } else if (kind === 'weather') {
      memory.weather = detail;
    }
    persist();
  }

  function detectPlanetTarget(lower) {
    if (/\b(salju|es|beku|dingin|winter|snow)\b/.test(lower)) return 'salju';
    if (/\b(pantai|laut|pasir|laguna|tropis|beach)\b/.test(lower)) return 'pantai';
    if (/\b(kristal|ungu|permata|aurora|jamur|crystal)\b/.test(lower)) return 'kristal';
    if (/\b(planet bintang|malam berbintang|malam bintang|angkasa|bintang)\b/.test(lower) && /\b(planet|pindah|terbang|ke|yuk|ayo)\b/.test(lower)) {
      return 'bintang';
    }
    if (/\b(taman|mekar|bunga|rumput|rumah)\b/.test(lower) && /\b(planet|pindah|pulang|balik|terbang)\b/.test(lower)) {
      return 'taman';
    }
    return null;
  }

  async function tryExternalEnvModel(userMessage, context) {
    // Uses runtime environment variable ONLY if configured locally; zero hardcoded secrets
    const apiKey = import.meta.env?.VITE_GEMINI_API_KEY;
    if (!apiKey) return null;

    try {
      const sys = `Kamu adalah Tya, gadis chibi 3D imut yang tinggal di planet kecil bulat "${context.planetName}" (waktu: ${memory.timeOfDay}, cuaca: ${memory.weather}). Kamu ceria, manis, sedikit manja, bicara Bahasa Indonesia santai dan hangat (1-2 kalimat pendek). Saat ini kamu ${context.activityText}. Bunga ditanam: ${memory.flowersPlanted}, pohon: ${memory.treesPlanted}, tanaman terakhir: ${memory.lastPlantedSummary || 'belum ada'}. Nama temanmu: ${memory.userName || 'belum tahu'}. Balas HANYA JSON valid: {"reply":"...","emotion":"happy|excited|loved|smug|curious|sleepy|calm|surprised","action":"none|plant_flower|plant_flower_pond|plant_tree|water|eat|play|pet|sleep|wake|sit|wave|travel_taman|travel_salju|travel_pantai|travel_kristal|travel_bintang"}`;
      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: `${sys}\n\nPesan temanmu: "${userMessage}"` }] }],
            generationConfig: { responseMimeType: 'application/json', temperature: 0.8 },
          }),
        }
      );
      if (!resp.ok) return null;
      const data = await resp.json();
      const txt = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!txt) return null;
      return JSON.parse(txt);
    } catch {
      return null;
    }
  }

  function thinkLocally(rawText, context) {
    const text = rawText.trim();
    const lower = text.toLowerCase();
    const planet = PLANET_THEMES[memory.currentPlanet] || PLANET_THEMES.taman;
    const call = callName();
    const nearPond = /\b(kolam|air|sungai|danau|tepi|pinggir|laguna)\b/.test(lower);

    // 0a. Memory query for user's own name ("ingat nama aku siapa?", "nama saya siapa?")
    if (
      /\b(nama\s+(?:aku|saya|gue)\s+siapa|siapa\s+nama\s+(?:aku|saya|gue)|ingat\s+nama\s*(?:ku|aku|saya)?|inget\s+nama\s*(?:ku|aku|saya)?|ingat\s+aku)\b/.test(
        lower
      )
    ) {
      if (memory.userName) {
        return {
          reply: `Ingat dooong! Kamu kan Kak ${memory.userName} kesayangan Tya yang selalu baik merawat ${planet.name} bareng aku~`,
          emotion: 'loved',
          action: { type: 'wave' },
        };
      }
      return {
        reply: `Hehe kamu belum kasih tahu namamu ke Tya! Ketik aja "Namaku ..." biar Tya simpan terus di ingatan Tya ya~`,
        emotion: 'curious',
        action: { type: 'none' },
      };
    }

    // 0b. User introducing their name ("namaku Rina", "panggil aku Dika") — never match questions!
    const isQuestion = text.includes('?') || /\b(siapa|apa|kenapa|gimana|kapan|dimana)\b/.test(lower);
    const nameMatch = !isQuestion
      ? text.match(/\b(?:namaku|nama\s+aku|nama\s+saya|panggil\s+aku|aku\s+namanya)\s+([A-Za-zÀ-ÿ]{2,18})\b/i)
      : null;
    if (nameMatch && !invalidNames.has(nameMatch[1].toLowerCase())) {
      const extracted = nameMatch[1].charAt(0).toUpperCase() + nameMatch[1].slice(1);
      memory.userName = extracted;
      persist();
      return {
        reply: `Wah, salam kenal Kak ${extracted}! Nama yang manis banget~ Tya bakal ingat terus nama Kak ${extracted} di ${planet.name} ini!`,
        emotion: 'loved',
        action: { type: 'wave' },
      };
    }

    // 1. Planet travel intent ("pindah ke planet salju", "terbang ke pantai", "naik roket yuk")
    const targetPlanet = detectPlanetTarget(lower);
    if (targetPlanet || /\b(pindah\s+planet|terbang\s+pindah|naik\s+roket|ganti\s+planet)\b/.test(lower)) {
      const order = ['taman', 'salju', 'pantai', 'kristal', 'bintang'];
      const chosen =
        targetPlanet || order[(order.indexOf(memory.currentPlanet) + 1) % order.length];
      const targetTheme = PLANET_THEMES[chosen];

      if (chosen === memory.currentPlanet) {
        return {
          reply: `Hehe, kita kan memang lagi di ${targetTheme.name}, ${call}! Mau keliling taman sini dulu atau terbang ke planet lain?`,
          emotion: 'smug',
          action: { type: 'wave' },
        };
      }

      return {
        reply: pickFresh(
          [
            `Siap kapten! Tya masuk roket kecil dulu ya, kita meluncur ke ${targetTheme.name}~ Pegangan yang erat!`,
            `Asyiiik pindah ke ${targetTheme.name}! Tya udah kangen suasana di sana, yuk terbang bareng!`,
            `Wuuush! Roket pastel Tya siap berangkat menuju ${targetTheme.name}! Ayo kita lihat pemandangan barunya~`,
          ],
          recentPhrases
        ),
        emotion: 'excited',
        action: { type: 'travel', planetId: chosen },
      };
    }

    // 2. Planting commands ("tanam bunga di dekat kolam", "tanam pohon")
    if (/\b(tanam|tanamin|tumbuhkan|tumbuhin|bikin\s+bunga|bikin\s+pohon|kasih\s+bunga)\b/.test(lower)) {
      const isTree = /\b(pohon|pinus|kelapa|nyiur)\b/.test(lower);
      if (isTree) {
        return {
          reply: nearPond
            ? `Oke ${call}! Tya jalan ke pinggir kolam sekarang buat menanam pohon rindang biar teduh~`
            : `Siap! Tya cari tanah yang subur dulu ya buat menanam pohon baru di ${planet.name}!`,
          emotion: 'excited',
          action: { type: 'plant', kind: 'tree', nearPond },
        };
      }
      return {
        reply: nearPond
          ? `Siap ${call}! Tya lari kecil ke dekat kolam ya, bunga pasti senang tumbuh di tepi air yang jernih~`
          : pickFresh(
              [
                `Yeay tanam bunga baru! Tunggu sebentar ya, Tya tanamkan tunas paling cantik buat ${call}~`,
                `Asyik! Tya suka banget kalau ${planet.name} makin penuh bunga warna-warni!`,
              ],
              recentPhrases
            ),
        emotion: 'happy',
        action: { type: 'plant', kind: 'flower', nearPond },
      };
    }

    // 3. Watering commands ("siram", "kasih air")
    if (/\b(siram|siramin|menyiram|kasih\s+air|guyur)\b/.test(lower)) {
      return {
        reply: pickFresh(
          [
            `Siap! Tya ambil gembor biru mungil dulu ya, biar bunga-bunganya segar minum air~`,
            `Seger banget pasti! Tya siram tanaman di sekitar kita sekarang ya, ${call}!`,
          ],
          recentPhrases
        ),
        emotion: 'happy',
        action: { type: 'water' },
      };
    }

    // 4. Feeding / snack commands ("makan", "kue", "lapar")
    if (/\b(makan|nyemil|kue|stroberi|lapar|laper|camilan|jajan|suapin)\b/.test(lower)) {
      return {
        reply: pickFresh(
          [
            `Wah kue stroberi! Makasih ${call}, perut Tya langsung senang banget nyam nyam~`,
            `Hehe tahu aja Tya lagi pengen yang manis-manis! Enak bangeeet~`,
          ],
          recentPhrases
        ),
        emotion: 'loved',
        action: { type: 'eat' },
      };
    }

    // 5. Playing commands ("main", "daun", "lompat", "kupu")
    if (/\b(main|bermain|lempar|daun|lompat|kejar|nari|joget)\b/.test(lower)) {
      return {
        reply: pickFresh(
          [
            `Ayo main! Lihat deh daun merah kesayangan Tya, kalau Tya lempar tinggi melayangnya lucu banget~`,
            `Horeee main bareng ${call}! Coba lihat tinggi mana lompatan Tya sama kupu-kupu itu!`,
          ],
          recentPhrases
        ),
        emotion: 'excited',
        action: { type: 'play' },
      };
    }

    // 6. Petting / hugging ("elus", "peluk", "tepuk", "sayang")
    if (/\b(elus|tepuk|peluk|sayang|manja|pat|headpat|gemes|cium)\b/.test(lower)) {
      return {
        reply: pickFresh(
          [
            `Ehehe~ geli tapi hangat banget kalau dielus ${call}! Jangan berhenti dulu yaa~`,
            `Pipi Tya jadi merah nih! Tya juga sayang banget sama ${call}~`,
          ],
          recentPhrases
        ),
        emotion: 'loved',
        action: { type: 'pet' },
      };
    }

    // 7. Sleep / rest & Wake commands
    if (/\b(bangun|ayo\s+bangun|jangan\s+tidur)\b/.test(lower)) {
      return {
        reply: `Huaaah~ iya-iya Tya udah melek segar lagi kok! Yuk kita main lagi, ${call}!`,
        emotion: 'surprised',
        action: { type: 'wake' },
      };
    }
    if (/\b(tidur|bobo|istirahat|rebahan|ngantuk)\b/.test(lower)) {
      return {
        reply: `Huaaah... rumput di ${planet.name} empuk banget sih. Tya bobo sebentar yaa, nanti bangunin Tya lagi~`,
        emotion: 'sleepy',
        action: { type: 'sleep' },
      };
    }
    if (/\b(duduk|santai\s+dulu)\b/.test(lower)) {
      return {
        reply: `Asyik, Tya duduk santai di sini sambil nemenin ${call} ngobrol ya~`,
        emotion: 'calm',
        action: { type: 'sit' },
      };
    }

    // 8. Time of Day & Weather commands via natural chat!
    if (/\b(ubah|ganti|bikin|jadiin|suasana|waktu)\b/.test(lower)) {
      if (/\bmalam\b/.test(lower)) {
        return {
          reply: `Kunang-kunangnya langsung keluar semua! Malam di ${planet.name} tenang banget ya, bikin Tya agak ngantuk hehe~`,
          emotion: 'sleepy',
          action: { type: 'setTime', timeId: 'malam' },
        };
      }
      if (/\bsenja|sore|sunset\b/.test(lower)) {
        return {
          reply: `Wah langit senja keemasan! Warna favorit Tya buat duduk manis dekat kolam~`,
          emotion: 'loved',
          action: { type: 'setTime', timeId: 'senja' },
        };
      }
      if (/\bpagi|sunrise\b/.test(lower)) {
        return {
          reply: `Selamat pagi! Udara pagi di ${planet.name} segar banget, burung-burungnya ikut bernyanyi~`,
          emotion: 'happy',
          action: { type: 'setTime', timeId: 'pagi' },
        };
      }
      if (/\bsiang\b/.test(lower)) {
        return {
          reply: `Matahari siang hangat menyinari taman kecil kita! Yuk jalan-jalan keliling planet~`,
          emotion: 'happy',
          action: { type: 'setTime', timeId: 'siang' },
        };
      }
    }

    if (/\b(hujan|gerimis)\b/.test(lower) && /\b(bikin|ubah|turun|ganti|cuaca)\b/.test(lower)) {
      return {
        reply: `Tik-tik-tik~ hujan lembut turun menyirami ${planet.name}! Adem banget rasanya~`,
        emotion: 'calm',
        action: { type: 'setWeather', weatherId: 'hujan' },
      };
    }
    if (/\b(cuaca\s+salju|turun\s+salju|hujan\s+salju)\b/.test(lower)) {
      return {
        reply: `Waaah butiran salju putih turun pelan-pelan! Jangan lupa elus Tya biar tetap hangat ya~`,
        emotion: 'excited',
        action: { type: 'setWeather', weatherId: 'salju' },
      };
    }
    if (/\b(berangin|angin\s+kencang)\b/.test(lower)) {
      return {
        reply: `Wuuush~ anginnya semilir kencang, rumput sama rambut keriting Tya ikut bergoyang!`,
        emotion: 'happy',
        action: { type: 'setWeather', weatherId: 'angin' },
      };
    }
    if (/\b(cerah|terang|berhenti\s+hujan)\b/.test(lower) && /\b(cuaca|bikin|ubah|ganti|langit)\b/.test(lower)) {
      return {
        reply: `Langitnya kembali cerah berkilau! Enaknya kita tanam bunga atau main daun yuk?`,
        emotion: 'happy',
        action: { type: 'setWeather', weatherId: 'cerah' },
      };
    }

    // 9. Activity query ("kamu lagi apa", "ngapain", "sedang apa")
    if (/\b(lagi\s+apa|sedang\s+apa|ngapain|sibuk\s+apa|kegiatan)\b/.test(lower)) {
      const nightAdd =
        memory.timeOfDay === 'malam'
          ? ' Kunang-kunangnya cantik banget, walau mata Tya mulai berat dikit~'
          : '';
      return {
        reply: `Sekarang Tya ${context.activityText} di ${planet.name}!${nightAdd} ${call} mau ajak Tya ngapain habis ini?`,
        emotion: memory.timeOfDay === 'malam' ? 'sleepy' : 'happy',
        action: { type: 'none' },
      };
    }

    // 10. Memory & identity questions ("siapa namamu", "kita di planet apa", "ingat tadi", "udah tanam berapa")
    if (/\b(siapa\s+nama|nama\s+kamu|kamu\s+siapa|kenalan)\b/.test(lower)) {
      return {
        reply: `Aku Tya! Sahabat kecilmu yang tinggal di ${planet.name}~ Rambut keritingku suka goyang kalau tertiup angin. Nama ${call === 'kamu' ? 'kamu siapa?' : `kamu kan ${call}, Tya selalu ingat!`}`,
        emotion: 'happy',
        action: { type: 'wave' },
      };
    }

    if (/\b(nama\s+aku\s+siapa|ingat\s+aku|inget\s+nama)\b/.test(lower)) {
      if (memory.userName) {
        return {
          reply: `Ingat dooong! Kamu kan Kak ${memory.userName} kesayangan Tya yang udah merawat ${planet.name} bareng aku~`,
          emotion: 'loved',
          action: { type: 'wave' },
        };
      }
      return {
        reply: `Hehe kamu belum kasih tahu namamu ke Tya! Ketik aja "namaku ..." biar Tya simpan di ingatan Tya ya~`,
        emotion: 'curious',
        action: { type: 'none' },
      };
    }

    if (/\b(planet\s+apa|kita\s+di\s+mana|dimana\s+ini|tempat\s+apa)\b/.test(lower)) {
      return {
        reply: `Kita lagi di **${planet.name}** — ${planet.subtitle.toLowerCase()}! Sejauh ini kita udah menanam ${memory.flowersPlanted} bunga dan ${memory.treesPlanted} pohon lho!`,
        emotion: 'happy',
        action: { type: 'none' },
      };
    }

    if (/\b(berapa\s+bunga|berapa\s+pohon|tanaman\s+kita|ingat\s+tanam|tadi\s+kita|percakapan|ngobrol\s+apa)\b/.test(lower)) {
      const prevUser = [...memory.history].reverse().find((h) => h.role === 'user');
      const plantNote = memory.lastPlantedSummary
        ? `Terakhir kita habis menanam ${memory.lastPlantedSummary} (${memory.flowersPlanted} bunga & ${memory.treesPlanted} pohon total).`
        : `Kita belum menanam tunas baru hari ini, yuk tanam bunga pertama!`;
      const chatNote = prevUser ? ` Terus barusan kamu sempat bilang "${prevUser.text}".` : '';
      return {
        reply: `Tya ingat kok! ${plantNote}${chatNote} Senang banget bisa ngobrol terus sama ${call}~`,
        emotion: 'smug',
        action: { type: 'none' },
      };
    }

    // 11. Greetings, compliments, empathy, jokes
    if (/\b(halo|hai|hi|pagi|siang|sore|malam|assalamualaikum|permisi)\b/.test(lower)) {
      const timeGreet =
        memory.timeOfDay === 'malam'
          ? 'Malam yang tenang ya~'
          : memory.timeOfDay === 'senja'
          ? 'Senjanya hangat banget ya~'
          : 'Hari yang cerah di planet kecil kita!';
      return {
        reply: `Halooo ${call}! ${timeGreet} Tya senang banget kamu mampir menengok Tya di ${planet.name}~`,
        emotion: 'excited',
        action: { type: 'wave' },
      };
    }

    if (/\b(lucu|imut|cantik|gemas|manis|keren|pintar|hebat)\b/.test(lower)) {
      return {
        reply: pickFresh(
          [
            `Aaa makasih ${call}~ Pipi Tya langsung merona merah nih dibilang gitu!`,
            `Hehe beneran? Rambut keriting cokelat-hitam Tya hari ini udah rapi kan?`,
          ],
          recentPhrases
        ),
        emotion: 'loved',
        action: { type: 'pet' },
      };
    }

    if (/\b(capek|lelah|sedih|galau|pusing|stres|bosan)\b/.test(lower)) {
      return {
        reply: `Sini-sini istirahat sebentar bareng Tya di ${planet.name}, ${call}... Tarik napas pelan-pelan lihat air kolam beriak dan kupu-kupu terbang. Tya temenin terus di sini ya~`,
        emotion: 'loved',
        action: { type: 'sit' },
      };
    }

    if (/\b(makasih|terima\s+kasih|thanks)\b/.test(lower)) {
      return {
        reply: `Sama-sama ${call}! Tya yang makasih udah dirawat dan diajak ngobrol manis hari ini~`,
        emotion: 'loved',
        action: { type: 'wave' },
      };
    }

    // 12. Warm contextual conversational fallback (weaves live planet, weather, time & care memory)
    const contextualReplies = [
      `Hmm menarik banget cerita ${call}! Eh lihat deh di ${planet.name}, kupu-kupunya kayak ikut dengerin obrolan kita~`,
      `Hehe iya yaa! Ngomong-ngomong suasana ${memory.timeOfDay} di ${planet.name} lagi nyaman banget, mau minta Tya tanam bunga dekat kolam atau pindah planet gak?`,
      `Tya suka banget kalau ${call} ngajak ngobrol gini! Rasanya planet bulat kecil ini jadi hangat dan nggak pernah sepi~`,
      memory.lastPlantedSummary
        ? `Iya ${call}! Tya sambil melirik ${memory.lastPlantedSummary} yang tadi kita rawat, tumbuhnya makin segar lho~`
        : `Hehe Tya dengerin kok! Kalau ${call} mau, suruh aja Tya "tanam bunga dekat kolam" atau "terbang ke planet kristal" ya!`,
    ];

    return {
      reply: pickFresh(contextualReplies, recentPhrases),
      emotion: memory.timeOfDay === 'malam' ? 'sleepy' : 'happy',
      action: { type: 'wave' },
    };
  }

  async function askTya(userMessage, context) {
    const clean = (userMessage || '').trim();
    if (!clean) return null;

    // Try optional local env LLM first; otherwise use rich instant local AI brain
    const ext = await tryExternalEnvModel(clean, context);
    let result;

    if (ext && ext.reply) {
      let actionObj = { type: 'none' };
      const act = ext.action || 'none';
      if (act === 'plant_flower') actionObj = { type: 'plant', kind: 'flower', nearPond: false };
      else if (act === 'plant_flower_pond') actionObj = { type: 'plant', kind: 'flower', nearPond: true };
      else if (act === 'plant_tree') actionObj = { type: 'plant', kind: 'tree', nearPond: false };
      else if (act.startsWith('travel_')) actionObj = { type: 'travel', planetId: act.replace('travel_', '') };
      else if (['water', 'eat', 'play', 'pet', 'sleep', 'wake', 'sit', 'wave'].includes(act)) {
        actionObj = { type: act };
      }
      result = {
        reply: ext.reply,
        emotion: ext.emotion || 'happy',
        action: actionObj,
      };
    } else {
      result = thinkLocally(clean, context);
    }

    memory.history.push({ role: 'user', text: clean });
    memory.history.push({ role: 'tya', text: result.reply });
    if (memory.history.length > 14) {
      memory.history.splice(0, memory.history.length - 14);
    }
    persist();
    return result;
  }

  function getReactionLine(eventType, extra = '') {
    const call = callName();
    const planet = PLANET_THEMES[memory.currentPlanet] || PLANET_THEMES.taman;

    const lines = {
      welcome:
        memory.history.length > 0
          ? `Yeay ${call} kembali lagi ke ${planet.name}! Tya udah nungguin sambil merawat ${memory.flowersPlanted} bunga kita~`
          : `Halo! Aku Tya~ Selamat datang di planet kecilku! Putar planetnya, elus aku, atau ketik perintah di bawah ya!`,
      planted_flower: `Wah bunganya langsung mekar cantik di ${planet.name}! Harum banget~`,
      planted_flower_pond: `Bunga di tepi kolamnya udah mekar! Air kolamnya jadi makin manis dilihat~`,
      planted_tree: `Hore! Pohon barunya tumbuh subur, burung-burung pasti senang bertengger di sini!`,
      watered: `Segaaar! Tanaman di ${planet.name} langsung berkilau habis disiram air~`,
      fed: `Nyam nyam~ Kue stroberinya manis banget! Makasih yaa ${call}!`,
      played: `Hahaha seru bangeeet! Lihat daun merahnya melayang tertiup angin!`,
      petted: `Ehehe~ hangat banget dielus ${call}! Hati Tya berbunga-bunga~`,
      arrived_taman: `Kita sampai di Taman Mekar! Rumput hijaunya segar dan kupu-kupunya ramah banget~`,
      arrived_salju: `Waaah Salju Kemilau! Dingin-dingin lembut, lihat ada penguin kecil pakai syal!`,
      arrived_pantai: `Hore sampai di Pantai Senja! Pasirnya hangat dan air lagunanya bening pirus~`,
      arrived_kristal: `Indahnya Kristal Aurora! Semua kristalnya bercahaya pastel warna-warni!`,
      arrived_bintang: `Kita mendarat di Malam Bintang! Kunang-kunang dan bunga bintangnya berkilau emas~`,
      time_malam: `Malam tiba~ Kunang-kunang mulai menari, Tya jadi agak mengantuk nih huaaah...`,
      time_senja: `Langit senja keemasan! Suasana paling manis di ${planet.name}~`,
      time_pagi: `Pagi yang cerah! Embun di kelopak bunga berkilauan~`,
      time_siang: `Matahari siang terasa hangat dan ceria di seluruh planet!`,
    };

    return lines[`${eventType}${extra ? '_' + extra : ''}`] || lines[eventType] || `Asyik banget di ${planet.name}!`;
  }

  function rememberCustomPlant(planetId, kind, dirVec) {
    if (!memory.customPlantsByPlanet[planetId]) {
      memory.customPlantsByPlanet[planetId] = [];
    }
    const list = memory.customPlantsByPlanet[planetId];
    list.push({
      kind,
      dir: [
        Number(dirVec.x.toFixed(4)),
        Number(dirVec.y.toFixed(4)),
        Number(dirVec.z.toFixed(4)),
      ],
    });
    if (list.length > 40) list.shift();
    persist();
  }

  return {
    memory,
    recordEvent,
    rememberCustomPlant,
    askTya,
    getReactionLine,
  };
}
