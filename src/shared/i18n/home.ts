// The text of the home page, apart from the rest.
import type { Localized } from '../types'

export const homeMessages = {
  navLabel: { en: 'Main', hi: 'मुख्य' },
  navHome: { en: 'Home', hi: 'होम' },
  navHow: { en: 'How it works', hi: 'कैसे काम करता है' },
  navShows: { en: 'What it shows', hi: 'क्या दिखाता है' },
  navSources: { en: 'Sources', hi: 'स्रोत' },
  open: { en: 'Open Parchi', hi: 'Parchi खोलें' },
  menuOpen: { en: 'Open menu', hi: 'मेन्यू खोलें' },
  menuClose: { en: 'Close menu', hi: 'मेन्यू बंद करें' },

  badge: { en: 'For anyone who takes medicines', hi: 'दवा लेने वाले हर व्यक्ति के लिए' },
  title: { en: 'Know what is in the medicines you take.', hi: 'जानें कि आपकी दवाओं में क्या है।' },
  heroText: {
    en: 'Type, paste or scan the names. Parchi shows what each medicine or Ayurvedic product contains, its side effects, and what to ask your doctor about when you take them together.',
    hi: 'नाम टाइप करें, पेस्ट करें या स्कैन करें। Parchi बताता है कि हर दवा या आयुर्वेदिक उत्पाद में क्या है, उसके साइड इफ़ेक्ट क्या हैं, और उन्हें साथ लेने पर डॉक्टर से क्या पूछना है।',
  },
  check: { en: 'Check what you take', hi: 'अपनी दवाएँ जाँचें' },
  filmPlay: { en: 'Play the film', hi: 'फ़िल्म चलाएँ' },
  filmPause: { en: 'Pause', hi: 'रोकें' },
  filmAbout: {
    en: 'A short film of Parchi, with no sound. Names of medicines are typed, and their contents and side effects are shown, with two findings about taking things together and an Ayurvedic herb. A sample bill is scanned and each name on it is confirmed. It ends on the name Parchi, with a reminder that this is not medical advice.',
    hi: 'Parchi की एक छोटी फ़िल्म, बिना आवाज़ की। दवाओं के नाम टाइप किए जाते हैं, उनके घटक और साइड इफ़ेक्ट दिखते हैं, साथ लेने के बारे में दो बातें और एक आयुर्वेदिक जड़ी-बूटी भी। एक नमूना बिल स्कैन होता है और उसका हर नाम पक्का किया जाता है। आख़िर में Parchi का नाम आता है, और यह याद दिलाया जाता है कि यह डॉक्टरी सलाह नहीं है।',
  },
  sampleList: { en: 'Sample list', hi: 'नमूना सूची' },
  andMore: { en: '{ingredient} + {count} more', hi: '{ingredient} + {count} और' },
  herb: { en: 'Herb', hi: 'जड़ी-बूटी' },
  heroAlert: {
    en: '{ingredient} is in both {a} and {b}, so the amounts add up.',
    hi: '{a} और {b} दोनों में {ingredient} है, इसलिए इसकी मात्रा जुड़ जाती है।',
  },
  askSomeone: { en: 'Ask your doctor or pharmacist.', hi: 'अपने डॉक्टर या फार्मासिस्ट से पूछें।' },

  figuresLabel: { en: 'What Parchi works from', hi: 'Parchi किस जानकारी से काम करता है' },
  figBrands: { en: 'names in the brand list', hi: 'ब्रांड सूची में नाम' },
  figBrandsNote: { en: 'Most from 2022. Newer ones may be missing.', hi: 'ज़्यादातर 2022 के हैं। नए नाम छूट सकते हैं।' },
  figPairs: { en: 'medicine pairs in the interaction data', hi: 'आपसी असर की जानकारी में दवाओं की जोड़ियाँ' },
  figPairsNote: { en: 'From DDInter', hi: 'DDInter से' },
  figAyurveda: { en: 'Ayurvedic herbs, recipes and products', hi: 'आयुर्वेदिक जड़ी-बूटियाँ, नुस्खे और उत्पाद' },
  figAyurvedaNote: { en: '{herbs} herbs, {recipes} recipes, {products} products', hi: '{herbs} जड़ी-बूटियाँ, {recipes} नुस्खे, {products} उत्पाद' },
  figSent: { en: 'names sent anywhere', hi: 'नाम जो कहीं भेजे जाते हैं' },
  figSentNote: { en: 'Your list and your scans stay on your device', hi: 'आपकी सूची और स्कैन आपके फ़ोन या कंप्यूटर पर ही रहते हैं' },

  howTitle: { en: 'How it works', hi: 'यह कैसे काम करता है' },
  howLead: {
    en: 'From the name on the pack to a question for your doctor, in four steps.',
    hi: 'पैकेट पर लिखे नाम से लेकर डॉक्टर से पूछने वाले सवाल तक, चार कदम।',
  },
  step1: { en: 'Type, paste or scan', hi: 'टाइप, पेस्ट या स्कैन करें' },
  step1Text: {
    en: 'Names from a strip, a bottle or a bill. A photo or PDF is read on your device.',
    hi: 'पत्ते, बोतल या बिल पर लिखे नाम। फ़ोटो या PDF आपके फ़ोन या कंप्यूटर पर ही पढ़ी जाती है।',
  },
  step2: { en: 'Confirm the names', hi: 'नाम पक्के करें' },
  step2Text: {
    en: 'When a name could mean two things, Parchi asks. It never guesses.',
    hi: 'जब एक नाम के दो मतलब हो सकते हैं, तो Parchi पूछता है। अंदाज़ा नहीं लगाता।',
  },
  step3: { en: 'See what is inside', hi: 'देखें कि अंदर क्या है' },
  step3Text: {
    en: 'The ingredients and amounts, formulas, side effects and who should be careful.',
    hi: 'घटक और उनकी मात्रा, रासायनिक सूत्र, साइड इफ़ेक्ट और किसे सावधानी रखनी चाहिए।',
  },
  step4: { en: 'Check them together', hi: 'साथ में जाँचें' },
  step4Text: {
    en: 'The same ingredient twice, known interactions, and medicine with Ayurveda.',
    hi: 'एक ही घटक दो बार, पहले से पता आपसी असर, और दवा के साथ आयुर्वेद।',
  },
  howSample: { en: 'Paracetamol, in three names (sample)', hi: 'Paracetamol, तीन नामों में (नमूना)' },

  compareTitle: { en: 'Three names. One ingredient.', hi: 'तीन नाम। एक घटक।' },
  compareLead: {
    en: 'Paracetamol is not written on this list. Parchi finds it in all three.',
    hi: 'इस सूची में Paracetamol कहीं नहीं लिखा है। Parchi इसे तीनों में ढूँढ लेता है।',
  },
  compareCaption: { en: 'As you type it, and as Parchi reads it (sample).', hi: 'जैसा आप लिखते हैं, और जैसा Parchi पढ़ता है (नमूना)।' },
  compareDrag: { en: 'Drag to compare.', hi: 'मिलाकर देखने के लिए खिसकाएँ।' },
  compareTyped: { en: 'As you type it', hi: 'जैसा आप लिखते हैं' },
  compareReads: { en: 'What Parchi reads', hi: 'Parchi क्या पढ़ता है' },
  compareEach: { en: 'in each tablet', hi: 'हर गोली में' },
  compareNowhere: { en: 'Paracetamol is not written anywhere here.', hi: 'यहाँ Paracetamol कहीं नहीं लिखा है।' },
  compareResult: {
    en: '{ingredient} is in all three, so the amounts add up. Ask your doctor or pharmacist before taking them together.',
    hi: 'तीनों में {ingredient} है, इसलिए इसकी मात्रा जुड़ जाती है। इन्हें साथ लेने से पहले अपने डॉक्टर या फार्मासिस्ट से पूछें।',
  },
  compareRange: { en: 'Move between the list as typed and what Parchi reads', hi: 'लिखी हुई सूची और Parchi के पढ़े हुए के बीच खिसकाएँ' },
  compareMoreTyped: { en: 'Showing more of the list as typed', hi: 'लिखी हुई सूची ज़्यादा दिख रही है' },
  compareMoreRead: { en: 'Showing more of what Parchi reads', hi: 'Parchi का पढ़ा हुआ ज़्यादा दिख रहा है' },

  informTitle: { en: 'It informs. You and your doctor decide.', hi: 'यह जानकारी देता है। फ़ैसला आपका और आपके डॉक्टर का।' },
  informLead: {
    en: 'Parchi never tells you that a mix is fine. It shows what deserves a question, and links the source where there is one.',
    hi: 'Parchi कभी नहीं कहता कि कोई मेल ठीक है। यह दिखाता है कि किस बात पर सवाल पूछना चाहिए, और जहाँ स्रोत है वहाँ उसका लिंक देता है।',
  },
  tiersLabel: { en: 'What you may see', hi: 'आपको क्या दिख सकता है' },
  tierImportant: { en: 'Ask before taking these together', hi: 'इन्हें साथ लेने से पहले पूछें' },
  tierNote: { en: 'Tell your doctor or pharmacist', hi: 'अपने डॉक्टर या फार्मासिस्ट को बताएँ' },
  notChecked: { en: 'Not checked', hi: 'जाँच नहीं हुई' },
  tierNotChecked: { en: 'We say what we could not check', hi: 'जो हम जाँच नहीं पाए, वह साफ़ बताते हैं' },
  showsContents: { en: 'Contents', hi: 'सामग्री' },
  showsFormulas: { en: 'Formulas', hi: 'रासायनिक सूत्र' },
  showsEffects: { en: 'Side effects', hi: 'साइड इफ़ेक्ट' },
  showsCareful: { en: 'Who should be careful', hi: 'किसे सावधानी रखनी चाहिए' },
  showsInteractions: { en: 'Interactions', hi: 'आपसी असर' },
  showsBanned: { en: 'Banned combinations', hi: 'प्रतिबंधित मेल' },
  showsMetals: { en: 'Metals in Ayurvedic products', hi: 'आयुर्वेदिक उत्पादों में धातुएँ' },

  cardsLabel: { en: 'What it covers and what it does not', hi: 'इसमें क्या है और क्या नहीं' },
  bothTitle: { en: 'Medicine and Ayurveda, side by side', hi: 'दवा और आयुर्वेद, साथ-साथ' },
  bothPlants: {
    en: 'Herbs come with their plant name, and their known compounds where there are any.',
    hi: 'हर जड़ी-बूटी के साथ उसके पौधे का वैज्ञानिक नाम, और जहाँ पता हों वहाँ उसके मुख्य तत्व।',
  },
  bothProducts: { en: 'Some common products show the ingredients their makers list.', hi: 'कुछ आम उत्पादों में वे चीज़ें दिखती हैं जो कंपनी ने लिखी हैं।' },
  bothProblems: { en: 'Known problems between a herb and a medicine are pointed out.', hi: 'जड़ी-बूटी और दवा के बीच पहले से पता दिक्कतें बताई जाती हैं।' },
  bothHindi: { en: 'Many names can be typed in Hindi too.', hi: 'कई नाम हिंदी में भी लिखे जा सकते हैं।' },
  limitsTitle: { en: 'What it does not know', hi: 'यह क्या नहीं जानता' },
  limitsReview: { en: 'No doctor or pharmacist has reviewed it yet.', hi: 'अभी तक किसी डॉक्टर या फार्मासिस्ट ने इसकी जाँच नहीं की है।' },
  limitsBrands: { en: 'Most brand names are from 2022. Newer ones may be missing.', hi: 'ज़्यादातर ब्रांड नाम 2022 के हैं। नए नाम छूट सकते हैं।' },
  limitsEffects: {
    en: 'Side effects cover the commonest ingredients. When it has none, it says so.',
    hi: 'साइड इफ़ेक्ट की जानकारी सबसे आम घटकों की है। जहाँ जानकारी नहीं है, वहाँ यह बता देता है।',
  },
  limitsDose: { en: 'It gives no dosing advice.', hi: 'यह दवा की खुराक के बारे में कोई सलाह नहीं देता।' },
  whereFrom: { en: 'Where the information comes from', hi: 'जानकारी कहाँ से आती है' },

  ctaTitle: { en: 'Check your own parchi.', hi: 'अपनी पर्ची जाँचें।' },
  ctaText: {
    en: 'It is free, needs no account, and works without a connection after your first visit. Scanning needs the internet the first time.',
    hi: 'यह मुफ़्त है, कोई खाता नहीं चाहिए, और पहली बार खोलने के बाद बिना इंटरनेट के चलता है। स्कैन के लिए पहली बार इंटरनेट चाहिए।',
  },
  seeSources: { en: 'See the sources', hi: 'स्रोत देखें' },
  footerNav: { en: 'Footer', hi: 'नीचे के लिंक' },
} satisfies Record<string, Localized>

export type HomeKey = keyof typeof homeMessages
