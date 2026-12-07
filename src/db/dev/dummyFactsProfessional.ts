import type { FactBank } from './dummyFactBank';

/** DEV ONLY. Fact banks for board-exam reviewees: NLE, Criminology, CPA, Engineering, Psychometrician, LET Prof Ed, business. */

const NURSING: FactBank = {
  key: 'nursing',
  language: 'en',
  facts: [
    ['What is the normal resting heart rate of an adult?', '60 to 100 beats per minute', '40 to 60 beats per minute', '100 to 120 beats per minute', '120 to 140 beats per minute'],
    ['What is the normal oral body temperature of an adult?', '36.1 to 37.2 C', '35.0 to 35.9 C', '37.8 to 38.5 C', '38.6 to 39.5 C'],
    ['A client is choking and cannot speak. What is the priority action?', 'Perform abdominal thrusts', 'Give a glass of water', 'Lay the client down', 'Call the physician first'],
    ['A deficiency of which vitamin causes scurvy?', 'Vitamin C', 'Vitamin A', 'Vitamin D', 'Vitamin K'],
    ['What is the first step of the nursing process?', 'Assessment', 'Diagnosis', 'Planning', 'Evaluation'],
    ['What is the normal respiratory rate of an adult per minute?', '12 to 20', '6 to 10', '22 to 30', '30 to 40'],
    ['What is the antidote for morphine overdose?', 'Naloxone', 'Flumazenil', 'Atropine', 'Vitamin K'],
    ['What is the recommended rate of chest compressions in adult CPR?', '100 to 120 per minute', '60 to 80 per minute', '80 to 100 per minute', '140 to 160 per minute'],
    ['How long should hand washing with soap and water last at least?', '20 seconds', '5 seconds', '10 seconds', '2 minutes'],
    ['Which blood type is the universal red cell donor?', 'O negative', 'AB positive', 'A positive', 'B negative'],
    ['Which insulin may be given intravenously?', 'Regular insulin', 'NPH insulin', 'Insulin glargine', 'Insulin detemir'],
    ['The Philippine Nursing Act of 2002 is which Republic Act?', 'Republic Act 9173', 'Republic Act 7164', 'Republic Act 8981', 'Republic Act 10912'],
  ],
  essays: [
    ['Discuss the five steps of the nursing process using a client with fever.', 'Assessment, diagnosis, planning, implementation, evaluation, each tied to the client.'],
    ['Explain how a nurse can prevent hospital-acquired infections.', 'Hand hygiene, aseptic technique, isolation precautions, proper disposal of sharps.'],
    ['Describe the nurse\'s role in teaching a newly diagnosed diabetic client.', null],
  ],
};

const CRIMINOLOGY: FactBank = {
  key: 'criminology',
  language: 'en',
  facts: [
    ['Who is regarded as the father of modern policing?', 'Sir Robert Peel', 'August Vollmer', 'Cesare Lombroso', 'Edmond Locard'],
    ['The Revised Penal Code of the Philippines is which Act?', 'Act No. 3815', 'Republic Act 6425', 'Republic Act 7438', 'Act No. 190'],
    ['The Comprehensive Dangerous Drugs Act of 2002 is which Republic Act?', 'Republic Act 9165', 'Republic Act 6425', 'Republic Act 9262', 'Republic Act 8353'],
    ['The Anti-Violence Against Women and Their Children Act is which Republic Act?', 'Republic Act 9262', 'Republic Act 9165', 'Republic Act 7610', 'Republic Act 8353'],
    ['Which principle states that every contact leaves a trace?', 'Locard\'s exchange principle', 'Daubert standard', 'Miranda doctrine', 'Corpus delicti rule'],
    ['What is the most common fingerprint pattern?', 'Loop', 'Whorl', 'Arch', 'Accidental'],
    ['What is the duration of reclusion perpetua?', '20 years and 1 day to 40 years', '12 years and 1 day to 20 years', '6 years and 1 day to 12 years', '6 months and 1 day to 6 years'],
    ['The PNP was created in 1990 by which Republic Act?', 'Republic Act 6975', 'Republic Act 8551', 'Republic Act 9708', 'Republic Act 4864'],
    ['Who proposed the theory of the "born criminal"?', 'Cesare Lombroso', 'Edmond Locard', 'Alphonse Bertillon', 'August Vollmer'],
    ['Who developed anthropometry as a way to identify criminals?', 'Alphonse Bertillon', 'Cesare Lombroso', 'Francis Galton', 'Hans Gross'],
    ['What is the "body of the crime" called in law?', 'Corpus delicti', 'Mens rea', 'Actus reus', 'Modus operandi'],
    ['What is the criminal intent behind an act called?', 'Mens rea', 'Corpus delicti', 'Modus operandi', 'Habeas corpus'],
  ],
  essays: [
    ['Discuss the difference between mala in se and mala prohibita.', 'Mala in se: wrong by nature, intent matters. Mala prohibita: wrong because the law prohibits them.'],
    ['Explain the stages of execution of a felony.', 'Attempted, frustrated and consummated, with the requirements of each.'],
    ['Describe how a crime scene should be preserved.', null],
  ],
};

const ACCOUNTANCY: FactBank = {
  key: 'accountancy',
  language: 'en',
  facts: [
    ['What is the basic accounting equation?', 'Assets = Liabilities + Equity', 'Assets = Liabilities - Equity', 'Equity = Assets + Liabilities', 'Liabilities = Assets + Equity'],
    ['An increase in an asset account is recorded on which side?', 'Left side (debit)', 'Right side', 'Either side', 'Neither side'],
    ['An increase in a revenue account is recorded on which side?', 'Right side', 'Left side (debit)', 'Either side', 'Neither side'],
    ['Which statement shows the financial position at a point in time?', 'Statement of financial position', 'Income statement', 'Statement of cash flows', 'Statement of changes in equity'],
    ['Which Philippine Accounting Standard covers the presentation of financial statements?', 'PAS 1', 'PAS 2', 'PAS 7', 'PAS 16'],
    ['Which Philippine Accounting Standard covers inventories?', 'PAS 2', 'PAS 16', 'PAS 36', 'PAS 38'],
    ['How is straight-line depreciation computed?', '(Cost - Salvage value) / Useful life', 'Cost / Salvage value', 'Cost x Useful life', '(Cost + Salvage value) / Useful life'],
    ['How is gross profit computed?', 'Net sales - Cost of goods sold', 'Net sales - Operating expenses', 'Net sales + Cost of goods sold', 'Revenue - Net income'],
    ['How is the current ratio computed?', 'Current assets / Current liabilities', 'Current liabilities / Current assets', 'Total assets / Total liabilities', 'Net income / Sales'],
    ['Which method matches bad debts expense to the period of the sale?', 'Allowance method', 'Direct write-off method', 'Cash basis', 'FIFO method'],
    ['What is the regular value-added tax rate in the Philippines?', '12%', '10%', '7%', '5%'],
    ['Which statement reports operating, investing and financing activities?', 'Statement of cash flows', 'Income statement', 'Trial balance', 'Statement of financial position'],
  ],
  essays: [
    ['Explain the difference between the accrual basis and the cash basis of accounting.', 'Accrual records revenue when earned and expenses when incurred; cash records only when cash moves.'],
    ['Discuss the steps in the accounting cycle.', null],
    ['Describe the auditor\'s responsibility in an audit of financial statements.', 'Obtain reasonable assurance that the statements are free from material misstatement and report an opinion.'],
  ],
};

const ENGINEERING: FactBank = {
  key: 'engineering',
  language: 'en',
  facts: [
    ['What does Ohm\'s law state?', 'V = IR', 'V = I / R', 'P = IR', 'I = VR'],
    ['What is the SI unit of stress?', 'Pascal', 'Newton', 'Joule', 'Watt'],
    ['Which material property is resistance to indentation?', 'Hardness', 'Ductility', 'Toughness', 'Malleability'],
    ['A concrete mix of 1:2:4 refers to which materials, in order?', 'Cement, sand, gravel', 'Sand, cement, gravel', 'Gravel, sand, cement', 'Water, cement, sand'],
    ['What is the area of a circle of radius r?', 'Pi r squared', '2 pi r', 'Pi d', '4 pi r squared'],
    ['What does Newton\'s second law state?', 'F = ma', 'F = mv', 'E = mc squared', 'P = F / A'],
    ['What is the SI unit of power?', 'Watt', 'Joule', 'Newton', 'Ampere'],
    ['Kirchhoff\'s current law says that at a node...', 'currents entering equal currents leaving', 'voltages around a loop add to zero', 'power in equals power out', 'current is proportional to voltage'],
    ['What does the slope of a velocity-time graph give?', 'Acceleration', 'Displacement', 'Speed', 'Force'],
    ['What is the standard frequency of electricity in the Philippines?', '60 Hz', '50 Hz', '100 Hz', '120 Hz'],
    ['What is the nominal household voltage in the Philippines?', '220 volts', '110 volts', '12 volts', '440 volts'],
    ['A beam supported at both ends is called a...', 'simply supported beam', 'cantilever beam', 'fixed beam', 'continuous beam'],
  ],
  essays: [
    ['Explain the difference between stress and strain.', 'Stress is force per unit area; strain is the change in length per original length.'],
    ['Discuss safety measures that should be followed on a construction site.', null],
    ['Describe how wind load from a typhoon is considered in building design.', null],
  ],
};

const PSYCHOLOGY: FactBank = {
  key: 'psychology',
  language: 'en',
  facts: [
    ['Who is known as the father of psychoanalysis?', 'Sigmund Freud', 'Carl Jung', 'B. F. Skinner', 'Ivan Pavlov'],
    ['Who is associated with classical conditioning?', 'Ivan Pavlov', 'B. F. Skinner', 'Albert Bandura', 'Jean Piaget'],
    ['What is the base level of Maslow\'s hierarchy of needs?', 'Physiological needs', 'Safety needs', 'Esteem needs', 'Self-actualization'],
    ['Who developed the first practical intelligence test?', 'Alfred Binet', 'David Wechsler', 'Charles Spearman', 'Lewis Terman'],
    ['What is the consistency of test scores across repeated testing called?', 'Reliability', 'Validity', 'Objectivity', 'Standardization'],
    ['What is the extent to which a test measures what it claims to measure?', 'Validity', 'Reliability', 'Norm', 'Percentile'],
    ['The Philippine Psychology Act of 2009 is which Republic Act?', 'Republic Act 10029', 'Republic Act 9258', 'Republic Act 11036', 'Republic Act 10175'],
    ['Which Piaget stage covers roughly ages 7 to 11?', 'Concrete operational', 'Sensorimotor', 'Preoperational', 'Formal operational'],
    ['What is Erikson\'s crisis for adolescence?', 'Identity versus role confusion', 'Trust versus mistrust', 'Industry versus inferiority', 'Intimacy versus isolation'],
    ['Which of these is a projective test?', 'Rorschach Inkblot Test', 'MMPI', 'WAIS', 'Stanford-Binet'],
    ['What is the middle score in a ranked distribution called?', 'Median', 'Mean', 'Mode', 'Range'],
    ['Who is associated with operant conditioning?', 'B. F. Skinner', 'Ivan Pavlov', 'Albert Bandura', 'Sigmund Freud'],
  ],
  essays: [
    ['Compare classical and operant conditioning with one example each.', 'Classical pairs stimuli; operant uses consequences to shape behavior.'],
    ['Discuss why a psychological test must be both reliable and valid.', null],
    ['Explain ethical issues in psychological assessment.', 'Informed consent, confidentiality, competence, test security.'],
  ],
};

const PROFESSIONAL_EDUCATION: FactBank = {
  key: 'profed',
  language: 'en',
  facts: [
    ['Who proposed the zone of proximal development?', 'Lev Vygotsky', 'Jean Piaget', 'Jerome Bruner', 'Erik Erikson'],
    ['What is the highest level of the revised Bloom\'s taxonomy?', 'Creating', 'Evaluating', 'Analyzing', 'Remembering'],
    ['The Magna Carta for Public School Teachers is which Republic Act?', 'Republic Act 4670', 'Republic Act 7836', 'Republic Act 10533', 'Republic Act 9155'],
    ['The Enhanced Basic Education Act of 2013 is which Republic Act?', 'Republic Act 10533', 'Republic Act 4670', 'Republic Act 7836', 'Republic Act 9293'],
    ['The Philippine Teachers Professionalization Act is which Republic Act?', 'Republic Act 7836', 'Republic Act 4670', 'Republic Act 10533', 'Republic Act 9155'],
    ['Who proposed the theory of multiple intelligences?', 'Howard Gardner', 'Jean Piaget', 'B. F. Skinner', 'Daniel Goleman'],
    ['Learning by watching and imitating a model is central to whose theory?', 'Albert Bandura', 'Lev Vygotsky', 'John Dewey', 'Jerome Bruner'],
    ['Assessment during instruction to improve learning is called...', 'formative assessment', 'summative assessment', 'diagnostic assessment', 'placement assessment'],
    ['Which of Kohlberg\'s levels comes first?', 'Preconventional', 'Conventional', 'Postconventional', 'Autonomous'],
    ['Which Piaget stage covers birth to about 2 years?', 'Sensorimotor', 'Preoperational', 'Concrete operational', 'Formal operational'],
    ['The Code of Ethics for Professional Teachers was adopted through which PRC resolution?', 'Resolution No. 435, s. 1997', 'Resolution No. 100, s. 2001', 'Resolution No. 52, s. 1986', 'Resolution No. 435, s. 2013'],
    ['What view holds that learners build knowledge from their own experience?', 'Constructivism', 'Behaviorism', 'Essentialism', 'Perennialism'],
  ],
  essays: [
    ['Explain how you would apply Vygotsky\'s zone of proximal development in a classroom.', 'Scaffolding, peer help, tasks just beyond what the learner can do alone.'],
    ['Discuss two strategies for managing a noisy classroom.', null],
    ['Describe the difference between formative and summative assessment, with an example of each.', null],
  ],
};

const BUSINESS: FactBank = {
  key: 'business',
  language: 'en',
  facts: [
    ['Which law says that as price rises, quantity demanded falls?', 'Law of demand', 'Law of supply', 'Law of diminishing returns', 'Say\'s law'],
    ['What does GDP stand for?', 'Gross Domestic Product', 'General Domestic Profit', 'Gross Daily Production', 'Government Debt Percentage'],
    ['Which is the central bank of the Philippines?', 'Bangko Sentral ng Pilipinas', 'Land Bank of the Philippines', 'Development Bank of the Philippines', 'Social Security System'],
    ['How is profit computed?', 'Total revenue - Total cost', 'Total revenue + Total cost', 'Total cost - Total revenue', 'Price x Quantity'],
    ['Which market structure has only one seller?', 'Monopoly', 'Oligopoly', 'Perfect competition', 'Monopsony'],
    ['What is inflation?', 'A general rise in prices', 'A general fall in prices', 'A rise in employment', 'A fall in the exchange rate'],
    ['What are the 4 Ps of the marketing mix?', 'Product, price, place, promotion', 'People, process, profit, price', 'Product, people, plan, profit', 'Price, packaging, place, policy'],
    ['What is opportunity cost?', 'The value of the next best alternative given up', 'The money paid for a product', 'The profit lost to taxes', 'The cost of producing one more unit'],
    ['Which agency registers the business name of a sole proprietorship?', 'DTI', 'SEC', 'BIR', 'CDA'],
    ['Which agency registers corporations and partnerships?', 'SEC', 'DTI', 'BIR', 'NEDA'],
    ['Which market has many sellers of identical products?', 'Perfect competition', 'Monopoly', 'Oligopoly', 'Monopolistic competition'],
    ['Who organizes and takes the risks of running a business?', 'Entrepreneur', 'Consumer', 'Auditor', 'Regulator'],
  ],
  essays: [
    ['Explain how a rise in demand affects equilibrium price and quantity.', 'Demand curve shifts right; both equilibrium price and quantity rise.'],
    ['Discuss the qualities of a successful entrepreneur.', null],
    ['Describe a simple marketing plan for a small neighborhood store.', null],
  ],
};

export const PROFESSIONAL_FACT_BANKS: readonly FactBank[] = [NURSING, CRIMINOLOGY, ACCOUNTANCY, ENGINEERING, PSYCHOLOGY, PROFESSIONAL_EDUCATION, BUSINESS];
