import type { FactBank } from './dummyFactBank';

/** DEV ONLY. Fact banks for general reviewers: Civil Service, LET Gen Ed, Senior High. */

const HISTORY: FactBank = {
  key: 'history',
  language: 'en',
  facts: [
    ['Who was the first President of the First Philippine Republic (Malolos Republic)?', 'Emilio Aguinaldo', 'Manuel L. Quezon', 'Andres Bonifacio', 'Jose P. Laurel'],
    ['In what year was Philippine independence proclaimed in Kawit, Cavite?', '1898', '1896', '1901', '1946'],
    ['What is the highest law of the land in the Philippines?', 'The 1987 Constitution', 'Republic Act 7160', 'The Revised Penal Code', 'The Civil Code'],
    ['How many senators sit in the Philippine Senate?', '24', '12', '20', '36'],
    ['How long is the term of the President of the Philippines?', 'Six years, without reelection', 'Four years, with one reelection', 'Six years, with one reelection', 'Five years, without reelection'],
    ['Who is known as the "Brains of the Katipunan"?', 'Emilio Jacinto', 'Andres Bonifacio', 'Gregorio del Pilar', 'Juan Luna'],
    ['Which law is the Local Government Code of 1991?', 'Republic Act 7160', 'Republic Act 6713', 'Republic Act 3019', 'Republic Act 9003'],
    ['Which law is the Code of Conduct and Ethical Standards for Public Officials and Employees?', 'Republic Act 6713', 'Republic Act 7160', 'Republic Act 9165', 'Republic Act 8749'],
    ['Which battle in 1521 ended with the death of Ferdinand Magellan?', 'Battle of Mactan', 'Battle of Tirad Pass', 'Battle of Manila Bay', 'Battle of Bataan'],
    ['Who was the first President of the Commonwealth of the Philippines?', 'Manuel L. Quezon', 'Sergio Osmena', 'Manuel Roxas', 'Emilio Aguinaldo'],
    ['In what year did the EDSA People Power Revolution take place?', '1986', '1972', '1983', '1992'],
    ['How many branches does the Philippine government have?', 'Three', 'Two', 'Four', 'Five'],
  ],
  essays: [
    ['Explain the principle of separation of powers and give one example of checks and balances.', 'Names the executive, legislative and judicial branches; an example such as a presidential veto or a court striking down a law earns full points.'],
    ['Discuss why ethics matter for public servants in the Philippines.', null],
    ['Describe the causes and effects of the 1986 EDSA People Power Revolution.', 'Causes: martial law, abuses, the Aquino assassination, the snap election. Effects: restored democracy and the 1987 Constitution.'],
  ],
};

const NUMERICAL: FactBank = {
  key: 'numerical',
  language: 'en',
  facts: [
    ['What is 25% of 480?', '120', '100', '125', '140'],
    ['Solve for x: 4x - 7 = 21.', '7', '6', '8', '28'],
    ['What is the area of a rectangle that is 12 cm long and 8 cm wide?', '96 sq cm', '40 sq cm', '20 sq cm', '192 sq cm'],
    ['What is the square root of 169?', '13', '14', '12', '17'],
    ['What is the sum of the interior angles of a triangle?', '180 degrees', '90 degrees', '270 degrees', '360 degrees'],
    ['What is the average of 12, 18, 24 and 30?', '21', '20', '24', '84'],
    ['What is 3/4 + 1/8?', '7/8', '4/12', '3/8', '1 1/8'],
    ['Write 0.375 as a fraction in lowest terms.', '3/8', '3/4', '5/8', '37/100'],
    ['What is the next number in the series 3, 6, 12, 24, ...?', '48', '36', '30', '42'],
    ['A car travels 240 km in 4 hours. What is its average speed?', '60 km/h', '40 km/h', '80 km/h', '96 km/h'],
    ['What is the value of 2 cubed times 3 squared?', '72', '36', '54', '48'],
    ['What is the least common multiple of 6 and 8?', '24', '48', '12', '14'],
  ],
  essays: [
    ['Two pipes fill a tank in 6 hours and 12 hours. How long do they take together? Show your solution.', '1/6 + 1/12 = 1/4 of the tank per hour, so 4 hours.'],
    ['Explain how to compute a percent increase and give an example.', null],
    ['Describe how estimation can help you check a computed answer.', 'Round the numbers, compute quickly, and compare it with the exact result.'],
  ],
};

const ENGLISH: FactBank = {
  key: 'english',
  language: 'en',
  facts: [
    ['What is the plural of "criterion"?', 'Criteria', 'Criterions', 'Criterias', 'Criterium'],
    ['What is the antonym of "benevolent"?', 'Malevolent', 'Generous', 'Kind', 'Charitable'],
    ['What is a synonym of "meticulous"?', 'Careful', 'Careless', 'Hasty', 'Lazy'],
    ['Fill in the blank: Neither of the boys ___ present.', 'was', 'were', 'are', 'be'],
    ['What part of speech names a person, place or thing?', 'Noun', 'Verb', 'Adjective', 'Adverb'],
    ['What is the past participle of "write"?', 'Written', 'Wrote', 'Writed', 'Writing'],
    ['Which punctuation mark ends a declarative sentence?', 'Period', 'Comma', 'Colon', 'Semicolon'],
    ['What figure of speech is "as brave as a lion"?', 'Simile', 'Metaphor', 'Irony', 'Oxymoron'],
    ['Which is the correct spelling?', 'Necessary', 'Neccessary', 'Necesary', 'Necessery'],
    ['What do you call words that sound alike but differ in meaning, such as "flour" and "flower"?', 'Homophones', 'Antonyms', 'Synonyms', 'Acronyms'],
    ['Which word is a conjunction?', 'Although', 'Quickly', 'Beautiful', 'Under'],
    ['What is the repetition of beginning consonant sounds called?', 'Alliteration', 'Assonance', 'Onomatopoeia', 'Hyperbole'],
  ],
  essays: [
    ['Write a short paragraph on why reading every day improves vocabulary.', null],
    ['Explain the difference between the active and the passive voice, with one example each.', 'Active: the subject does the action. Passive: the subject receives it. Both examples must be grammatical.'],
    ['Discuss how to find the main idea of a passage.', 'Look for the topic sentence, the repeated ideas, and what the details support.'],
  ],
};

const SCIENCE: FactBank = {
  key: 'science',
  language: 'en',
  facts: [
    ['What is the powerhouse of the cell?', 'Mitochondria', 'Nucleus', 'Ribosome', 'Golgi apparatus'],
    ['Which gas do plants take in during photosynthesis?', 'Carbon dioxide', 'Oxygen', 'Nitrogen', 'Hydrogen'],
    ['What is the chemical symbol for sodium?', 'Na', 'So', 'S', 'Sd'],
    ['What is the SI unit of force?', 'Newton', 'Joule', 'Watt', 'Pascal'],
    ['What is the pH of a neutral solution?', '7', '0', '14', '1'],
    ['Which planet is closest to the Sun?', 'Mercury', 'Venus', 'Mars', 'Earth'],
    ['What is the change of water from liquid to gas called?', 'Evaporation', 'Condensation', 'Sublimation', 'Precipitation'],
    ['Who formulated the three laws of motion?', 'Isaac Newton', 'Galileo Galilei', 'Albert Einstein', 'Johannes Kepler'],
    ['What is the chemical formula of table salt?', 'NaCl', 'KCl', 'CaCO3', 'NaOH'],
    ['Which part of the blood carries oxygen?', 'Red blood cells', 'White blood cells', 'Platelets', 'Plasma'],
    ['What is the most abundant gas in Earth\'s atmosphere?', 'Nitrogen', 'Oxygen', 'Carbon dioxide', 'Argon'],
    ['What is the SI unit of electric current?', 'Ampere', 'Volt', 'Ohm', 'Watt'],
  ],
  essays: [
    ['Explain how photosynthesis and respiration depend on each other.', 'Photosynthesis makes glucose and oxygen; respiration uses them and returns carbon dioxide and water.'],
    ['Describe the water cycle and why it matters to farmers.', null],
    ['Discuss one way people can reduce their effect on climate change.', null],
  ],
};

const FILIPINO: FactBank = {
  key: 'filipino',
  language: 'fil',
  facts: [
    ['Sino ang may-akda ng "Florante at Laura"?', 'Francisco Balagtas', 'Jose Rizal', 'Lope K. Santos', 'Amado V. Hernandez'],
    ['Ano ang pambansang wika ng Pilipinas?', 'Filipino', 'Tagalog', 'Ingles', 'Cebuano'],
    ['Ano ang kasalungat ng salitang "masipag"?', 'Tamad', 'Matiyaga', 'Maalalahanin', 'Mabait'],
    ['Anong bahagi ng pananalita ang pangalan ng tao, hayop, bagay o lugar?', 'Pangngalan', 'Pandiwa', 'Pang-uri', 'Pang-abay'],
    ['Sino ang tinaguriang Ama ng Wikang Pambansa?', 'Manuel L. Quezon', 'Jose Rizal', 'Lope K. Santos', 'Francisco Balagtas'],
    ['Anong buwan ipinagdiriwang ang Buwan ng Wika?', 'Agosto', 'Marso', 'Disyembre', 'Hunyo'],
    ['Sino ang sumulat ng "Banaag at Sikat"?', 'Lope K. Santos', 'Jose Rizal', 'Francisco Balagtas', 'Severino Reyes'],
    ['Anong bahagi ng pananalita ang naglalarawan sa pangngalan?', 'Pang-uri', 'Pandiwa', 'Pangatnig', 'Pang-ukol'],
    ['Ano ang tawag sa mahabang tulang pasalaysay tungkol sa mga bayani at kababalaghan?', 'Epiko', 'Alamat', 'Sanaysay', 'Talumpati'],
    ['Ang "Biag ni Lam-ang" ay epiko ng anong pangkat?', 'Ilokano', 'Bisaya', 'Tagalog', 'Maranao'],
    ['Ano ang tawag sa kuwentong hayop ang mga tauhan at may aral?', 'Pabula', 'Parabula', 'Alamat', 'Nobela'],
    ['Ilang titik mayroon ang makabagong alpabetong Filipino?', '28', '20', '26', '31'],
  ],
  essays: [
    ['Ipaliwanag kung bakit mahalaga ang paggamit ng wikang Filipino sa paaralan.', null],
    ['Ilarawan ang isang akdang pampanitikan na nagustuhan mo at ang aral nito.', 'Binabanggit ang pamagat, buod at isang aral.'],
    ['Ihambing ang alamat at pabula.', 'Alamat: pinagmulan ng bagay o lugar. Pabula: hayop na tauhan na may aral.'],
  ],
};

const GEOGRAPHY: FactBank = {
  key: 'geography',
  language: 'en',
  facts: [
    ['What is the capital city of the Philippines?', 'Manila', 'Quezon City', 'Makati', 'Pasay'],
    ['What is the largest island in the Philippines?', 'Luzon', 'Mindanao', 'Samar', 'Palawan'],
    ['What is the highest mountain in the Philippines?', 'Mount Apo', 'Mount Mayon', 'Mount Pulag', 'Mount Halcon'],
    ['What is the longest river in the Philippines?', 'Cagayan River', 'Pasig River', 'Agusan River', 'Pampanga River'],
    ['What is the largest lake in the Philippines?', 'Laguna de Bay', 'Lake Taal', 'Lake Lanao', 'Lake Sebu'],
    ['Which volcano in Albay is known for its almost perfect cone?', 'Mayon Volcano', 'Taal Volcano', 'Mount Pinatubo', 'Kanlaon Volcano'],
    ['What is the imaginary line at 0 degrees latitude called?', 'Equator', 'Prime meridian', 'Tropic of Cancer', 'International Date Line'],
    ['Which continent has the largest population?', 'Asia', 'Africa', 'Europe', 'North America'],
    ['In what year was ASEAN founded?', '1967', '1945', '1975', '1992'],
    ['The Philippines lies in which earthquake- and volcano-prone zone?', 'Pacific Ring of Fire', 'Mid-Atlantic Ridge', 'Great Rift Valley', 'Alpide Belt'],
    ['Which bridge connects Samar and Leyte?', 'San Juanico Bridge', 'Candaba Viaduct', 'Marcelo Fernan Bridge', 'Jones Bridge'],
    ['Which is the largest ocean on Earth?', 'Pacific Ocean', 'Atlantic Ocean', 'Indian Ocean', 'Arctic Ocean'],
  ],
  essays: [
    ['Explain why the Philippines experiences many typhoons and earthquakes.', 'Location along the typhoon belt and the Pacific Ring of Fire.'],
    ['Describe how climate affects the way people in your region live and work.', null],
    ['Discuss one benefit and one challenge of ASEAN membership for the Philippines.', null],
  ],
};

const INFORMATION_TECHNOLOGY: FactBank = {
  key: 'it',
  language: 'en',
  facts: [
    ['What does CPU stand for?', 'Central Processing Unit', 'Central Program Utility', 'Computer Personal Unit', 'Core Processing Update'],
    ['Which of these is an output device?', 'Monitor', 'Keyboard', 'Mouse', 'Scanner'],
    ['What does HTML stand for?', 'HyperText Markup Language', 'HighText Machine Language', 'Hyperlink Text Mode Language', 'Home Tool Markup Language'],
    ['What is the binary number 1010 in decimal?', '10', '8', '12', '5'],
    ['Which protocol secures web browsing with encryption?', 'HTTPS', 'FTP', 'SMTP', 'POP3'],
    ['Which language is used to query a relational database?', 'SQL', 'HTML', 'CSS', 'JSON'],
    ['What does RAM stand for?', 'Random Access Memory', 'Read Access Module', 'Rapid Array Memory', 'Run Application Mode'],
    ['Which shortcut copies the selected item in Windows?', 'Ctrl + C', 'Ctrl + V', 'Ctrl + X', 'Ctrl + Z'],
    ['Which of these is an operating system?', 'Linux', 'Chrome', 'Python', 'Excel'],
    ['Which spreadsheet function adds up a range of cells?', 'SUM', 'COUNT', 'AVERAGE', 'MAX'],
    ['How many bits are in one byte?', '8', '4', '16', '10'],
    ['Which data structure follows first in, first out?', 'Queue', 'Stack', 'Tree', 'Graph'],
  ],
  essays: [
    ['Explain how a strong password protects an account and how to make one.', 'Long, unique, mixed characters, never reused; a password manager helps.'],
    ['Describe the difference between hardware and software with two examples each.', null],
    ['Discuss two risks of sharing personal information online.', null],
  ],
};

export const GENERAL_FACT_BANKS: readonly FactBank[] = [HISTORY, NUMERICAL, ENGLISH, SCIENCE, FILIPINO, GEOGRAPHY, INFORMATION_TECHNOLOGY];
