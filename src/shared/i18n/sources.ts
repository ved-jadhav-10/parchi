// The text of the Sources page, apart from the rest so that it loads only with that page.
import type { Localized } from '../types'

export const sourcesMessages = {
  intro: {
    en: 'Parchi was put together from the sources below. A clinician has not reviewed any of it.',
    hi: 'Parchi नीचे लिखे स्रोतों से बना है। इसमें से किसी चीज़ की किसी डॉक्टर ने जाँच नहीं की है।',
  },

  cannot: { en: 'What Parchi cannot do', hi: 'Parchi क्या नहीं कर सकता' },
  cannotReview: { en: 'It has not been reviewed by a clinician and is not medical advice.', hi: 'इसकी किसी डॉक्टर ने जाँच नहीं की है और यह इलाज की सलाह नहीं है।' },
  cannotComplete: { en: 'Its lists are not complete. If nothing is found, that does not mean there is nothing.', hi: 'इसकी सूचियाँ पूरी नहीं हैं। कुछ न मिलने का मतलब यह नहीं कि कुछ है ही नहीं।' },
  cannotPerson: { en: 'It does not know how much you take, your age or your illnesses.', hi: 'यह नहीं जानता कि आप कितनी दवा लेते हैं, आपकी उम्र क्या है या आपको कौन सी बीमारी है।' },
  cannotHandwriting: { en: 'It does not read handwriting.', hi: 'यह हाथ की लिखावट नहीं पढ़ता।' },

  privacy: { en: 'Your privacy', hi: 'आपकी निजता' },
  privacyStays: {
    en: 'What you type or save stays on your device. There are no accounts and no tracking.',
    hi: 'आप जो लिखते या सेव करते हैं, वह आपके फ़ोन या कंप्यूटर पर ही रहता है। कोई खाता नहीं बनता और आप पर नज़र नहीं रखी जाती।',
  },
  privacyScan: { en: 'Files and photos you scan are read on your device and are not sent anywhere.', hi: 'आप जो फ़ाइल या फ़ोटो स्कैन करते हैं, वह आपके फ़ोन या कंप्यूटर पर ही पढ़ी जाती है और कहीं भेजी नहीं जाती।' },
  privacyStored: {
    en: 'Your language choice is remembered on the device. Your list is kept there only if you ask.',
    hi: 'आपकी चुनी हुई भाषा इसी फ़ोन या कंप्यूटर पर याद रखी जाती है। आपकी सूची वहाँ तभी रखी जाती है जब आप कहें।',
  },

  from: { en: 'Where it comes from', hi: 'कहाँ से' },
  gaps: { en: 'Known gaps', hi: 'क्या कमी है' },
  checkedOn: { en: 'Checked on {date}.', hi: '{date} को जाँचा गया।' },
  fetchedOn: { en: 'Downloaded on {date}.', hi: '{date} को डाउनलोड किया गया।' },
  noLicence: { en: 'We have not recorded a licence for these pages. We link to them.', hi: 'इन पन्नों का कोई लाइसेंस हमने दर्ज नहीं किया है। हम इनका लिंक देते हैं।' },

  brands: { en: 'Brand names and what is in them', hi: 'ब्रांड के नाम और उनकी सामग्री' },
  brandsFrom: {
    en: '{entries} names, with {ingredients} medicine ingredients. Most come from a public dataset, Indian-Medicine-Dataset, collected from the Tata 1mg website in 2022. {byHand} were added or checked by hand against pharmacy and maker pages. Parchi does not use the dataset’s prices or side effect text.',
    hi: '{entries} नाम, जिनमें दवा के {ingredients} घटक हैं। ज़्यादातर एक सार्वजनिक डेटासेट Indian-Medicine-Dataset से हैं, जो 2022 में Tata 1mg वेबसाइट से जमा किया गया था। {byHand} नाम दवा की दुकानों और कंपनियों के पन्नों से मिलाकर हाथ से जोड़े या जाँचे गए। डेटासेट के दाम और साइड इफ़ेक्ट वाला पाठ Parchi इस्तेमाल नहीं करता।',
  },
  brandsWhen: { en: 'The dataset is from 2022. The latest names added by hand were checked on {date}.', hi: 'डेटासेट 2022 का है। हाथ से जोड़े गए सबसे नए नाम {date} को जाँचे गए।' },
  brandsLicence: { en: 'Licence: the dataset is labelled MIT.', hi: 'लाइसेंस: डेटासेट पर MIT लिखा है।' },
  brandsGaps: {
    en: 'Newer brands are missing. The dataset lists at most two ingredients, so a medicine may hold more. Makers change contents, so check your pack.',
    hi: 'नए ब्रांड नहीं हैं। डेटासेट में ज़्यादा से ज़्यादा दो घटक लिखे होते हैं, इसलिए दवा में और भी चीज़ें हो सकती हैं। कंपनियाँ सामग्री बदलती हैं, इसलिए अपना पत्ता देखें।',
  },

  formulas: { en: 'Chemical formulas', hi: 'रासायनिक सूत्र' },
  formulasFrom: { en: 'PubChem. {count} ingredients have a formula.', hi: 'PubChem. {count} घटकों का सूत्र है।' },
  formulasLicence: { en: 'Licence: public domain.', hi: 'लाइसेंस: पब्लिक डोमेन।' },
  formulasGaps: { en: 'Mixtures and biologic medicines have no single formula, and some ingredients were not found.', hi: 'मिश्रण और जैविक दवाओं का कोई एक सूत्र नहीं होता, और कुछ घटक मिले नहीं।' },

  effects: { en: 'Side effects of medicines', hi: 'दवाओं के साइड इफ़ेक्ट' },
  effectsFrom: {
    en: 'UK public sector health information, US drug labels (read through openFDA, linked on DailyMed), UK product information (eMC), the European Medicines Agency, and a few pages from the medicine regulators of Ireland (HPRA), New Zealand (Medsafe), Japan (PMDA), Canada and Ethiopia. Parchi makes its own short lists from them and translates them into Hindi. These organisations did not write or check what Parchi shows.',
    hi: 'ब्रिटेन के सार्वजनिक क्षेत्र की स्वास्थ्य जानकारी, अमेरिका के दवा लेबल (openFDA से पढ़े गए, लिंक DailyMed पर), ब्रिटेन की उत्पाद जानकारी (eMC), European Medicines Agency, और आयरलैंड (HPRA), न्यूज़ीलैंड (Medsafe), जापान (PMDA), कनाडा और इथियोपिया की दवा नियामक संस्थाओं के कुछ पन्ने। Parchi इनसे अपनी छोटी सूचियाँ बनाता है और उनका हिंदी अनुवाद करता है। Parchi जो दिखाता है वह इन संस्थाओं ने न लिखा है, न जाँचा है।',
  },
  effectsLicence: {
    en: 'Licence: openFDA is public domain. We have not recorded a licence for the eMC pages or those of the other regulators.',
    hi: 'लाइसेंस: openFDA पब्लिक डोमेन है। eMC और दूसरी नियामक संस्थाओं के पन्नों का कोई लाइसेंस हमने दर्ज नहीं किया है।',
  },
  effectsGaps: {
    en: 'There is data for {count} of {total} medicine ingredients. The lists are short and do not hold every side effect.',
    hi: 'दवा के {total} घटकों में से {count} की जानकारी है। सूचियाँ छोटी हैं और उनमें हर साइड इफ़ेक्ट नहीं है।',
  },

  together: { en: 'Medicines taken together', hi: 'साथ ली जाने वाली दवाएँ' },
  togetherFrom: {
    en: '{rules} rules written by hand from US drug labels and UK product information. Which medicines are of one kind comes mostly from the WHO ATC classification. Other pairs come from DDInter 2.0. Parchi uses a reduced copy: only which two ingredients, and how serious DDInter rates the pair. It has {pairs} pairs among {ingredients} ingredients.',
    hi: 'अमेरिका के दवा लेबल और ब्रिटेन की उत्पाद जानकारी से हाथ से लिखे {rules} नियम। कौन सी दवाएँ एक ही तरह की हैं, यह ज़्यादातर WHO ATC वर्गीकरण से लिया गया है। बाकी जोड़े DDInter 2.0 से हैं। Parchi उसकी छोटी की हुई प्रति इस्तेमाल करता है: सिर्फ़ कौन से दो घटक, और DDInter उस जोड़े को कितना गंभीर मानता है। इसमें {ingredients} घटकों के {pairs} जोड़े हैं।',
  },
  togetherLicence: {
    en: 'Licence: DDInter 2.0 is under CC BY-NC-SA 4.0: it needs credit, is for non-commercial use, and copies must keep the same licence. We have not recorded a licence for the other pages.',
    hi: 'लाइसेंस: DDInter 2.0, CC BY-NC-SA 4.0 पर है: श्रेय देना ज़रूरी है, सिर्फ़ गैर-व्यावसायिक इस्तेमाल हो सकता है, और प्रति पर भी यही लाइसेंस रहता है। बाकी पन्नों का कोई लाइसेंस हमने दर्ज नहीं किया है।',
  },
  togetherGaps: {
    en: 'DDInter’s download covers only some groups of medicines, and some medicines sold in India are not in it, such as aceclofenac and nimesulide.',
    hi: 'DDInter के डाउनलोड में दवाओं के कुछ ही समूह हैं, और भारत में बिकने वाली कुछ दवाएँ उसमें नहीं हैं, जैसे aceclofenac और nimesulide।',
  },

  recipes: { en: 'Herbs and Ayurvedic products', hi: 'जड़ी-बूटियाँ और आयुर्वेदिक उत्पाद' },
  recipesFrom: {
    en: '{recipes} classical recipes from the Ayurvedic Formulary of India, Part I (Government of India). {products} branded products from their Tata 1mg listings. {herbs} herbs, with plant compounds from research papers listed on PubMed.',
    hi: 'आयुर्वेदिक फ़ॉर्मुलरी ऑफ़ इंडिया, भाग 1 (भारत सरकार) से {recipes} पारंपरिक नुस्खे। Tata 1mg पर दी गई जानकारी से {products} ब्रांड वाले उत्पाद। {herbs} जड़ी-बूटियाँ, जिनके पौधे वाले यौगिक PubMed पर दर्ज शोध पत्रों से हैं।',
  },
  recipesGaps: {
    en: 'Only these recipes and products are here. Recipes differ between texts and makers, and a maker may change a product.',
    hi: 'यहाँ सिर्फ़ इतने ही नुस्खे और उत्पाद हैं। अलग ग्रंथों और कंपनियों के नुस्खे अलग होते हैं, और कंपनी उत्पाद बदल सकती है।',
  },

  herbs: { en: 'Herb side effects, clashes and notices', hi: 'जड़ी-बूटियों के साइड इफ़ेक्ट, टकराव और सूचनाएँ' },
  herbsFrom: {
    en: 'LiverTox and NCCIH (US), the European Medicines Agency, research papers on PubMed, the Australian and New Zealand medicine regulators, and for metals and toxic plants, legal texts and reports about them. There are {rules} herb and medicine rules and {notices} notices.',
    hi: 'LiverTox और NCCIH (अमेरिका), European Medicines Agency, PubMed के शोध पत्र, ऑस्ट्रेलिया और न्यूज़ीलैंड की दवा नियामक संस्थाएँ, और धातुओं व ज़हरीले पौधों के लिए कानूनी पाठ और उन पर खबरें। जड़ी-बूटी और दवा के {rules} नियम और {notices} सूचनाएँ हैं।',
  },
  herbsGaps: {
    en: 'How often a side effect happens is mostly not known. Herbs are not checked against each other.',
    hi: 'कोई साइड इफ़ेक्ट कितनी बार होता है, यह ज़्यादातर पता नहीं है। जड़ी-बूटियों को आपस में नहीं जाँचा जाता।',
  },

  banned: { en: 'Medicine combinations banned in India', hi: 'भारत में प्रतिबंधित दवा-मिश्रण' },
  bannedFrom: {
    en: '{entries} entries, from the CDSCO list of {first} and a notification of {second}. The second was taken from a news report (Medical Dialogues), not from the official gazette.',
    hi: '{entries} प्रविष्टियाँ, {first} की CDSCO सूची और {second} की अधिसूचना से। दूसरी एक खबर (Medical Dialogues) से ली गई है, सरकारी राजपत्र से नहीं।',
  },
  bannedWhen: { en: 'The date we checked these lists is not recorded.', hi: 'ये सूचियाँ हमने किस दिन जाँचीं, यह दर्ज नहीं है।' },
  bannedGaps: { en: 'Only these two lists are checked. Earlier and later bans are not here.', hi: 'सिर्फ़ ये दो सूचियाँ जाँची जाती हैं। इनसे पहले या बाद के प्रतिबंध यहाँ नहीं हैं।' },

  software: { en: 'Fonts and software', hi: 'फ़ॉन्ट और सॉफ़्टवेयर' },
  softwareFonts: { en: 'Fonts: Plus Jakarta Sans and Noto Sans Devanagari, SIL Open Font License 1.1.', hi: 'फ़ॉन्ट: Plus Jakarta Sans और Noto Sans Devanagari, SIL Open Font License 1.1.' },
  softwareCode: {
    en: 'Software: React, fastest-levenshtein and double-metaphone (MIT).',
    hi: 'सॉफ़्टवेयर: React, fastest-levenshtein और double-metaphone (MIT).',
  },
  softwareScan: { en: 'For scanning: PDF.js and Tesseract.js (Apache 2.0).', hi: 'स्कैन के लिए: PDF.js और Tesseract.js (Apache 2.0).' },
  softwareTexts: { en: 'Full licence texts', hi: 'लाइसेंस के पूरे पाठ' },

  project: { en: 'The project', hi: 'प्रोजेक्ट' },
  projectLink: { en: 'Parchi on GitHub', hi: 'GitHub पर Parchi' },
} satisfies Record<string, Localized>
