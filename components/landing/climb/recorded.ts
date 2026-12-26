/**
 * Answers from the Sarvam APIs, recorded on 26 December 2026 with a sample
 * voice note and a sample bill. Nothing here was edited. A clip carries its
 * loudness 20 times a second, 0 to 9, for the waveform and the beak.
 */
export interface Clip { src: string; loud: string }

/** Bulbul speaks the note, Saaras writes it down. */
export const HEARD = {
  "text": "यार, बिजली का बिल 30 तारीख़ तक भरना है, लैंडलॉर्ड को लीज़ का रिप्लाई देना है एंड आई स्टिल हैव नॉट कॉल्ड द प्लंबर।",
  "clip": {
    "src": "/voice/said.mp3",
    "loud": "03998851000002679426772496488540005640079663018554747877776301100288666586105666662027863058767575676666426776510000067610006885388257830179756415744330000"
  }
};

/** DeepSeek V4.1 Flash on Token Factory finds the tasks, Prism says how likely it is that waiting hurts. */
export const TASKS = [
  {
    "title": "Pay electricity bill",
    "due": "2026-12-30",
    "step": "Open the bill and check the amount due.",
    "harm": 0.7541915394787425
  },
  {
    "title": "Reply to landlord about lease",
    "due": null,
    "step": "Reread the lease message and note questions.",
    "harm": 0.16940588134972326
  },
  {
    "title": "Call the plumber",
    "due": null,
    "step": "Find the plumber's number and dial it.",
    "harm": 0.3979384110732902
  }
];

/** Blocks found by Document AI. The box is x1, y1, x2, y2 as a share of the page. */
export const BLOCKS: { text: string; box: [number, number, number, number] }[] = [
  {
    "text": "Example Electricity Board",
    "box": [
      0.064,
      0.051,
      0.684,
      0.088
    ]
  },
  {
    "text": "BILL",
    "box": [
      0.857,
      0.048,
      0.936,
      0.075
    ]
  },
  {
    "text": "Sample bill, not a real account",
    "box": [
      0.062,
      0.094,
      0.42,
      0.116
    ]
  },
  {
    "text": "Customer  Consumer no.\nMeera Nair  0042 7781 09\nBilling period  Bill date\n25 Nov to 24 Dec 2026  24 Dec 2026",
    "box": [
      0.061,
      0.159,
      0.69,
      0.288
    ]
  },
  {
    "text": "Charge  Units  Amount (INR)\nEnergy charge  212  1,484.00\nFixed charge  1  150.00\nElectricity duty    206.00",
    "box": [
      0.064,
      0.32,
      0.934,
      0.531
    ]
  },
  {
    "text": "Total to pay",
    "box": [
      0.093,
      0.604,
      0.326,
      0.637
    ]
  },
  {
    "text": "INR 1,840.00",
    "box": [
      0.666,
      0.604,
      0.903,
      0.635
    ]
  },
  {
    "text": "Pay before 30 December 2026",
    "box": [
      0.061,
      0.688,
      0.546,
      0.718
    ]
  },
  {
    "text": "A late fee of INR 100 is added after this date.",
    "box": [
      0.06,
      0.733,
      0.602,
      0.757
    ]
  }
];
/** Prism on the text of that page: how likely it is a bill. */
export const IS_BILL = 0.9900498736123655;

/** Sarvam 105B writes the note, Mayura translates it, Bulbul reads it. */
export const NOTES: { code: string; name: string; own: string; text: string; done: string; clip: Clip }[] = [
  {
    "code": "en-IN",
    "name": "English",
    "own": "English",
    "text": "Pay the electricity bill by 30 December. Reread the lease message and note questions. Find the plumber's number and dial it.",
    "done": "It is done.",
    "clip": {
      "src": "/voice/en.mp3",
      "loud": "049878285465402430319535765420042876300115883178501018200674424330000037699986178851197654556105651046422055777677420018831132654100000000007767873158654750577543454100005675176432210100000"
    }
  },
  {
    "code": "hi-IN",
    "name": "Hindi",
    "own": "हिन्दी",
    "text": "30 दिसंबर तक बिजली का बिल चुका दें। पट्टा संदेश को दोबारा पढ़ें और प्रश्नों को नोट करें। नलसाज़ का नंबर खोजें और उसे डायल करें।",
    "done": "यह हो गया।",
    "clip": {
      "src": "/voice/hi.mp3",
      "loud": "03986237057869615933495459469449732514874442100000761069407886762218556387475056466530560059421982489987621162210000099850598401678675760217522554049672065577765135221000"
    }
  },
  {
    "code": "ta-IN",
    "name": "Tamil",
    "own": "தமிழ்",
    "text": "டிசம்பர் 30-க்குள் மின்சார கட்டணத்தைச் செலுத்துங்கள். குத்தகை செய்தியை மீண்டும் படித்து அதில் உள்ள கேள்விகளை குறித்து வைத்துக்கொள்ளுங்கள். பிளம்பரின் எண்ணைக் கண்டுபிடித்து அதை டயல் செய்யுங்கள்.",
    "done": "முடிந்துவிட்டது.",
    "clip": {
      "src": "/voice/ta.mp3",
      "loud": "048717867949850069350287588782498742713573083055404432310000005800393665119754779667678756627743005410000373676655601995445587600744045661150355432321000000679666945566645561385571644115636437417794306845434320000"
    }
  },
  {
    "code": "bn-IN",
    "name": "Bengali",
    "own": "বাংলা",
    "text": "30শে ডিসেম্বর বিদ্যুৎ বিল পরিশোধ করবেন। লিজ বার্তা পুনরায় পড়ুন এবং প্রশ্নগুলি নোট করুন। প্লাম্বারের নম্বরটি খুঁজে বের করুন এবং ডায়াল করুন।",
    "done": "সম্পন্ন হয়ে গেছে।",
    "clip": {
      "src": "/voice/bn.mp3",
      "loud": "003982226835403755588620000000278431682039740695532540035311321000005688600099500950466767883068565310000836752029522076584641000268850114323100000698544894755894458100731053173795317755310007367651986555212222100000"
    }
  },
  {
    "code": "te-IN",
    "name": "Telugu",
    "own": "తెలుగు",
    "text": "డిసెంబర్ 30వ తేదీ నాటికి విద్యుత్ బిల్లు చెల్లించండి. లీజు సందేశాన్ని తిరిగి చదివి ప్రశ్నలను గమనించండి. ప్లంబర్‌ని సంప్రదించే నంబరు కనుగొని, దానిని డయల్ చేయండి.",
    "done": "పూర్తయింది.",
    "clip": {
      "src": "/voice/te.mp3",
      "loud": "0677136569576203966663056526656653321455324523962266556117556751456441000067997284086547622764455404664360176454651057211575656664276566551154544310000179547933413856626541574664485721665449554322897554553865563116444443320000"
    }
  }
];
