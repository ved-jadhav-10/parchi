// Every word the film itself says, in both languages. What is on screen inside the captures comes from the app.
// The opening and closing lines are the home page's own (src/shared/i18n/home.ts).
// Medicine names stay in Latin letters. Never "safe" or "approved", no dosing advice.
export type Lang = 'en' | 'hi'

const en = {
  hero: ['Know what is in the', 'medicines you take.'],
  badge: 'For anyone who takes medicines',
  slip: {
    title: 'Sample list',
    rows: [
      ['Dolo 650', 'Paracetamol 650 mg'],
      ['Sinarest', 'Paracetamol + 2 more'],
      ['Thyronorm 50', 'Levothyroxine 50 mcg'],
      ['Ashwagandha', 'Herb'],
    ],
    important: 'Important',
    finding: 'Paracetamol is in both Dolo 650 and Sinarest, so the amounts add up.',
    foot: 'Ask your doctor or pharmacist.',
  },
  type: 'Type the name on the strip.',
  contents: 'See what is inside.',
  sideEffects: 'And the side effects to watch for.',
  together: 'See what to ask your doctor about.',
  ayurveda: 'Ayurvedic products too.',
  scan: 'Or scan a bill. You confirm every name.',
  promise: 'Your list stays on your device.',
  outro: ['Check your own', 'parchi.'],
  notAdvice: 'Not medical advice. Ask your doctor or pharmacist.',
}

const hi: typeof en = {
  hero: ['जानें कि आपकी', 'दवाओं में क्या है।'],
  badge: 'दवा लेने वाले हर व्यक्ति के लिए',
  slip: {
    title: 'नमूना सूची',
    rows: [
      ['Dolo 650', 'Paracetamol 650 mg'],
      ['Sinarest', 'Paracetamol + 2 और'],
      ['Thyronorm 50', 'Levothyroxine 50 mcg'],
      ['Ashwagandha', 'जड़ी-बूटी'],
    ],
    important: 'ध्यान दें',
    finding: 'Dolo 650 और Sinarest दोनों में Paracetamol है, इसलिए इसकी मात्रा जुड़ जाती है।',
    foot: 'अपने डॉक्टर या फार्मासिस्ट से पूछें।',
  },
  type: 'पत्ते पर लिखा नाम टाइप करें।',
  contents: 'देखें कि अंदर क्या है।',
  sideEffects: 'और किन साइड इफ़ेक्ट पर नज़र रखें।',
  together: 'जानें डॉक्टर से क्या पूछना है।',
  ayurveda: 'आयुर्वेदिक चीज़ें भी।',
  scan: 'या बिल स्कैन करें। हर नाम आप खुद पक्का करें।',
  promise: 'आपकी सूची आपके फ़ोन या कंप्यूटर पर ही रहती है।',
  outro: ['अपनी पर्ची', 'जाँचें।'],
  notAdvice: 'यह डॉक्टरी सलाह नहीं है। अपने डॉक्टर या फार्मासिस्ट से पूछें।',
}

export const STRINGS = { en, hi }
