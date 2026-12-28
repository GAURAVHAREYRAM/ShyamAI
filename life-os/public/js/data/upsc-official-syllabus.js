/**
 * Official UPSC Civil Services Examination (CSE) Complete Syllabus
 * Sources:
 *  - Drishti IAS UPSC CSE Syllabus PDF (Prelims Paper I & II + Mains GS I, II, III, IV + Prep Strategy)
 *  - NEXT IAS UPSC CSE Mathematics Optional Syllabus PDF (Paper I Units 1–6 & Paper II Units 1–7)
 *
 * Each entry maps cleanly to the imported day-wise UPSC timetable subjects where covered,
 * and honestly marks `inPdfPlan: false` for official syllabus areas not covered by the timetable PDF.
 */

export const UPSC_SYLLABUS_PAPERS = [
  {
    key: 'Prelims Paper I',
    shortLabel: 'Prelims I',
    subtitle: '200 Marks · Objective MCQ (Merit for Mains)',
    accent: 'blue',
    source: 'Drishti IAS PDF (p. 5)'
  },
  {
    key: 'Prelims Paper II (CSAT)',
    shortLabel: 'CSAT',
    subtitle: '200 Marks · Qualifying Paper (Minimum 33%)',
    accent: 'cyan',
    source: 'Drishti IAS PDF (p. 6)'
  },
  {
    key: 'Mains GS Paper I',
    shortLabel: 'GS-I',
    subtitle: 'Indian Heritage and Culture, History and Geography of the World and Society',
    accent: 'orange',
    source: 'Drishti IAS PDF (pp. 8–9)'
  },
  {
    key: 'Mains GS Paper II',
    shortLabel: 'GS-II',
    subtitle: 'Governance, Constitution, Polity, Social Justice and International Relations',
    accent: 'indigo',
    source: 'Drishti IAS PDF (pp. 10–11)'
  },
  {
    key: 'Mains GS Paper III',
    shortLabel: 'GS-III',
    subtitle: 'Technology, Economic Development, Bio-diversity, Environment, Security and Disaster Management',
    accent: 'emerald',
    source: 'Drishti IAS PDF (pp. 12–13)'
  },
  {
    key: 'Mains GS Paper IV',
    shortLabel: 'GS-IV',
    subtitle: 'Ethics, Integrity and Aptitude',
    accent: 'pink',
    source: 'Drishti IAS PDF (pp. 14–15)'
  },
  {
    key: 'Maths Optional Paper I',
    shortLabel: 'Maths I',
    subtitle: 'Linear Algebra, Calculus, Analytic Geometry, ODEs, Dynamics & Statics, Vector Analysis',
    accent: 'purple',
    source: 'NEXT IAS Maths Syllabus PDF (Paper I)'
  },
  {
    key: 'Maths Optional Paper II',
    shortLabel: 'Maths II',
    subtitle: 'Algebra, Real & Complex Analysis, LPP, PDEs, Numerical Analysis & Computer Programming, Mechanics & Fluid Dynamics',
    accent: 'violet',
    source: 'NEXT IAS Maths Syllabus PDF (Paper II)'
  }
];

export const UPSC_PREP_STRATEGY = {
  prelimsFormulas: [
    'Cover as widely as possible — revise regularly what has been covered.',
    'Maintain a proper balance between memorisation and understanding — both are needed.',
    'Quality of coverage is more important than the quantity of material covered.'
  ],
  prelimsSteps: [
    'Start with Previous Years Question Papers (PYQs) to understand what UPSC actually asks and filter relevant material.',
    'Cover or revise NCERT books (or solve NCERT-based MCQs and make notes from solutions if short on time).',
    'Read a daily newspaper every day for current affairs, conceptual nuances, and sustaining the reading habit.'
  ],
  mainsNote:
    'Keep your Mains strategy flexible: concentrate on daily scheduled study while continuously refining answer writing, notes, and error logs around your own strengths and weak areas.'
};

export const OFFICIAL_UPSC_SYLLABUS = [
  /* =========================================================================
     PRELIMS PAPER I (200 MARKS) — Drishti IAS PDF p. 5
     ========================================================================= */
  {
    id: 'usyl_p1_01',
    paper: 'Prelims Paper I',
    unit: 'P1.1',
    area: 'Current Events of National and International Importance',
    detail: 'Current Events of National and International Importance.',
    subtopics: ['Daily newspaper & editorials', 'National & international current affairs', 'Government schemes & reports'],
    pdfSubjects: [],
    inPdfPlan: false
  },
  {
    id: 'usyl_p1_02',
    paper: 'Prelims Paper I',
    unit: 'P1.2',
    area: 'History of India and Indian National Movement',
    detail: 'History of India (Ancient, Medieval, Modern) and Indian National Movement.',
    subtopics: ['Ancient India', 'Medieval India', 'Modern Indian History', 'Indian National Movement'],
    pdfSubjects: ['GS::Ancient India', 'GS::Medieval India', 'GS::Modern Indian History'],
    inPdfPlan: true
  },
  {
    id: 'usyl_p1_03',
    paper: 'Prelims Paper I',
    unit: 'P1.3',
    area: 'Indian and World Geography — Physical, Social, Economic Geography of India and the World',
    detail: 'Indian and World Geography — Physical, Social, Economic Geography of India and the World.',
    subtopics: ['Physical Geography', 'Social Geography', 'Economic Geography', 'India & World Maps'],
    pdfSubjects: ['GS::Geography'],
    inPdfPlan: true
  },
  {
    id: 'usyl_p1_04',
    paper: 'Prelims Paper I',
    unit: 'P1.4',
    area: 'Indian Polity and Governance — Constitution, Political System, Panchayati Raj, Public Policy, Rights Issues, etc.',
    detail: 'Indian Polity and Governance — Constitution, Political System, Panchayati Raj, Public Policy, Rights Issues, etc.',
    subtopics: ['Constitution', 'Political System', 'Panchayati Raj', 'Public Policy', 'Rights Issues'],
    pdfSubjects: ['GS::Indian Polity', 'GS::Governance'],
    inPdfPlan: true
  },
  {
    id: 'usyl_p1_05',
    paper: 'Prelims Paper I',
    unit: 'P1.5',
    area: 'Economic and Social Development — Sustainable Development, Poverty, Inclusion, Demographics, Social Sector Initiatives',
    detail: 'Economic and Social Development — Sustainable Development, Poverty, Inclusion, Demographics, Social Sector Initiatives, etc.',
    subtopics: ['Sustainable Development', 'Poverty & Inclusion', 'Demographics', 'Social Sector Initiatives'],
    pdfSubjects: ['GS::Indian Economy', 'GS::Indian Society & Social Justice'],
    inPdfPlan: true
  },
  {
    id: 'usyl_p1_06',
    paper: 'Prelims Paper I',
    unit: 'P1.6',
    area: 'General issues on Environmental Ecology, Bio-diversity and Climate Change',
    detail: 'General issues on Environmental ecology, Bio-diversity and Climate Change — that do not require subject specialization.',
    subtopics: ['Environmental Ecology', 'Bio-diversity', 'Climate Change'],
    pdfSubjects: ['GS::Environment & Ecology'],
    inPdfPlan: true
  },
  {
    id: 'usyl_p1_07',
    paper: 'Prelims Paper I',
    unit: 'P1.7',
    area: 'General Science',
    detail: 'General Science (Physics, Chemistry, Biology & everyday scientific concepts).',
    subtopics: ['General Biology', 'General Physics & Chemistry', 'Everyday Science'],
    pdfSubjects: ['GS::Science & Technology'],
    inPdfPlan: true
  },

  /* =========================================================================
     PRELIMS PAPER II / CSAT (200 MARKS, 33% QUALIFYING) — Drishti IAS PDF p. 6
     ========================================================================= */
  {
    id: 'usyl_p2_01',
    paper: 'Prelims Paper II (CSAT)',
    unit: 'CSAT.1',
    area: 'Comprehension; Interpersonal Skills including Communication Skills',
    detail: 'Comprehension; Interpersonal Skills including Communication Skills.',
    subtopics: ['Reading Comprehension', 'Inference & Assumption', 'Interpersonal & Communication Skills'],
    pdfSubjects: [],
    inPdfPlan: false
  },
  {
    id: 'usyl_p2_02',
    paper: 'Prelims Paper II (CSAT)',
    unit: 'CSAT.2',
    area: 'Logical Reasoning and Analytical Ability',
    detail: 'Logical Reasoning and Analytical Ability.',
    subtopics: ['Syllogisms', 'Seating & Puzzles', 'Blood Relations & Coding', 'Analytical Deductions'],
    pdfSubjects: [],
    inPdfPlan: false
  },
  {
    id: 'usyl_p2_03',
    paper: 'Prelims Paper II (CSAT)',
    unit: 'CSAT.3',
    area: 'Decision Making and Problem Solving',
    detail: 'Decision Making and Problem Solving.',
    subtopics: ['Decision Making Scenarios', 'Structured Problem Solving'],
    pdfSubjects: [],
    inPdfPlan: false
  },
  {
    id: 'usyl_p2_04',
    paper: 'Prelims Paper II (CSAT)',
    unit: 'CSAT.4',
    area: 'General Mental Ability',
    detail: 'General Mental Ability.',
    subtopics: ['Number Series', 'Clocks & Calendars', 'Direction Sense', 'Venn Diagrams'],
    pdfSubjects: [],
    inPdfPlan: false
  },
  {
    id: 'usyl_p2_05',
    paper: 'Prelims Paper II (CSAT)',
    unit: 'CSAT.5',
    area: 'Basic Numeracy (Numbers and their Relations, Orders of Magnitude, etc. — Class X level)',
    detail: 'Basic Numeracy (Numbers and their Relations, Orders of Magnitude, etc. — Class X level).',
    subtopics: ['Number System', 'Percentages & Ratios', 'Permutation & Combination', 'Probability & Averages'],
    pdfSubjects: [],
    inPdfPlan: false
  },
  {
    id: 'usyl_p2_06',
    paper: 'Prelims Paper II (CSAT)',
    unit: 'CSAT.6',
    area: 'Data Interpretation (charts, graphs, tables, data sufficiency etc. — Class X level)',
    detail: 'Data Interpretation (charts, graphs, tables, data sufficiency etc. — Class X level).',
    subtopics: ['Charts & Graphs', 'Tables', 'Data Sufficiency'],
    pdfSubjects: [],
    inPdfPlan: false
  },

  /* =========================================================================
     MAINS GS PAPER I — Drishti IAS PDF pp. 8–9
     ========================================================================= */
  {
    id: 'usyl_gs1_01',
    paper: 'Mains GS Paper I',
    unit: 'GS1.1',
    area: 'Indian Culture – Salient aspects of Art Forms, Literature and Architecture from ancient to modern times',
    detail: 'Indian Culture – Salient aspects of Art Forms, Literature and Architecture from ancient to modern times.',
    subtopics: ['Art Forms', 'Literature', 'Architecture (Ancient to Modern)'],
    pdfSubjects: [],
    inPdfPlan: false
  },
  {
    id: 'usyl_gs1_02',
    paper: 'Mains GS Paper I',
    unit: 'GS1.2',
    area: 'Modern Indian History from about the middle of the eighteenth century until the present',
    detail: 'Modern Indian History from about the middle of the eighteenth century until the present — significant events, personalities, issues.',
    subtopics: ['Mid-18th Century to Present', 'Significant Events', 'Personalities & Issues'],
    pdfSubjects: ['GS::Modern Indian History'],
    inPdfPlan: true
  },
  {
    id: 'usyl_gs1_03',
    paper: 'Mains GS Paper I',
    unit: 'GS1.3',
    area: 'The Freedom Struggle — its various stages and important contributors/contributions from different parts of the country',
    detail: 'The Freedom Struggle — its various stages and important contributors/contributions from different parts of the country.',
    subtopics: ['Stages of Freedom Struggle', 'Regional & National Contributors'],
    pdfSubjects: ['GS::Modern Indian History'],
    inPdfPlan: true
  },
  {
    id: 'usyl_gs1_04',
    paper: 'Mains GS Paper I',
    unit: 'GS1.4',
    area: 'Post-independence Consolidation and Reorganization within the country',
    detail: 'Post-independence Consolidation and Reorganization within the country.',
    subtopics: ['Integration of Princely States', 'Linguistic Reorganization', 'Post-1947 Consolidation'],
    pdfSubjects: [],
    inPdfPlan: false
  },
  {
    id: 'usyl_gs1_05',
    paper: 'Mains GS Paper I',
    unit: 'GS1.5',
    area: 'History of the World (from 18th century: Industrial Revolution, World Wars, Colonization, Decolonization, Political Philosophies)',
    detail: 'History of the World will include events from 18th century such as Industrial Revolution, world wars, Redrawal of National Boundaries, Colonization, Decolonization, political philosophies like Communism, Capitalism, Socialism etc. — their forms and effect on the society.',
    subtopics: ['Industrial Revolution', 'World Wars & Redrawal of Boundaries', 'Colonization & Decolonization', 'Communism, Capitalism, Socialism'],
    pdfSubjects: [],
    inPdfPlan: false
  },
  {
    id: 'usyl_gs1_06',
    paper: 'Mains GS Paper I',
    unit: 'GS1.6',
    area: 'Salient features of Indian Society, Diversity of India',
    detail: 'Salient features of Indian Society, Diversity of India.',
    subtopics: ['Salient Features of Indian Society', 'Diversity of India'],
    pdfSubjects: ['GS::Indian Society & Social Justice'],
    inPdfPlan: true
  },
  {
    id: 'usyl_gs1_07',
    paper: 'Mains GS Paper I',
    unit: 'GS1.7',
    area: 'Role of Women & Women’s Organization, Population, Poverty, Developmental Issues, Urbanization',
    detail: 'Role of Women and Women’s Organization, Population and Associated Issues, Poverty and Developmental issues, Urbanization, their problems and their remedies.',
    subtopics: ['Women & Women’s Organizations', 'Population & Associated Issues', 'Poverty & Developmental Issues', 'Urbanization: Problems & Remedies'],
    pdfSubjects: ['GS::Indian Society & Social Justice'],
    inPdfPlan: true
  },
  {
    id: 'usyl_gs1_08',
    paper: 'Mains GS Paper I',
    unit: 'GS1.8',
    area: 'Effects of Globalization on Indian society',
    detail: 'Effects of Globalization on Indian society.',
    subtopics: ['Globalization & Culture', 'Economic & Social Impact on India'],
    pdfSubjects: ['GS::Indian Society & Social Justice'],
    inPdfPlan: true
  },
  {
    id: 'usyl_gs1_09',
    paper: 'Mains GS Paper I',
    unit: 'GS1.9',
    area: 'Social Empowerment, Communalism, Regionalism & Secularism',
    detail: 'Social Empowerment, Communalism, Regionalism & Secularism.',
    subtopics: ['Social Empowerment', 'Communalism', 'Regionalism', 'Secularism'],
    pdfSubjects: ['GS::Indian Society & Social Justice'],
    inPdfPlan: true
  },
  {
    id: 'usyl_gs1_10',
    paper: 'Mains GS Paper I',
    unit: 'GS1.10',
    area: 'Salient features of World’s Physical Geography',
    detail: 'Salient features of World’s Physical Geography.',
    subtopics: ['Geomorphology', 'Climatology', 'Oceanography'],
    pdfSubjects: ['GS::Geography'],
    inPdfPlan: true
  },
  {
    id: 'usyl_gs1_11',
    paper: 'Mains GS Paper I',
    unit: 'GS1.11',
    area: 'Distribution of Key Natural Resources & Location of Primary, Secondary, and Tertiary Sector Industries',
    detail: 'Distribution of Key Natural Resources across the world (including South Asia and the Indian sub-continent); factors responsible for the location of primary, secondary, and tertiary sector industries in various parts of the world (including India).',
    subtopics: ['Global & South Asia Natural Resources', 'Primary, Secondary & Tertiary Industrial Location'],
    pdfSubjects: ['GS::Geography'],
    inPdfPlan: true
  },
  {
    id: 'usyl_gs1_12',
    paper: 'Mains GS Paper I',
    unit: 'GS1.12',
    area: 'Important Geophysical Phenomena & Changes in Critical Geographical Features (Water-bodies, Ice-caps, Flora & Fauna)',
    detail: 'Important Geophysical Phenomena such as earthquakes, Tsunami, Volcanic activity, cyclone etc., geographical features and their location — changes in critical geographical features (including water-bodies and ice-caps) and in flora and fauna and the effects of such changes.',
    subtopics: ['Earthquakes, Tsunami, Volcanoes, Cyclones', 'Water-bodies & Ice-caps Changes', 'Flora & Fauna Impacts'],
    pdfSubjects: ['GS::Geography'],
    inPdfPlan: true
  },

  /* =========================================================================
     MAINS GS PAPER II — Drishti IAS PDF pp. 10–11
     ========================================================================= */
  {
    id: 'usyl_gs2_01',
    paper: 'Mains GS Paper II',
    unit: 'GS2.1',
    area: 'Indian Constitution — Historical Underpinnings, Evolution, Features, Amendments, Significant Provisions & Basic Structure',
    detail: 'Indian Constitution — Historical Underpinnings, Evolution, Features, Amendments, Significant Provisions and Basic Structure.',
    subtopics: ['Historical Underpinnings & Evolution', 'Salient Features', 'Amendments', 'Basic Structure Doctrine'],
    pdfSubjects: ['GS::Indian Polity'],
    inPdfPlan: true
  },
  {
    id: 'usyl_gs2_02',
    paper: 'Mains GS Paper II',
    unit: 'GS2.2',
    area: 'Functions & Responsibilities of Union and States, Federal Structure, Devolution of Powers & Finances to Local Levels',
    detail: 'Functions and Responsibilities of the Union and the States, Issues and Challenges Pertaining to the Federal Structure, Devolution of Powers and Finances up to Local Levels and Challenges Therein.',
    subtopics: ['Union & State Functions', 'Federalism Challenges', 'Local Level Devolution & Finances'],
    pdfSubjects: ['GS::Indian Polity'],
    inPdfPlan: true
  },
  {
    id: 'usyl_gs2_03',
    paper: 'Mains GS Paper II',
    unit: 'GS2.3',
    area: 'Separation of Powers between various organs, Dispute Redressal Mechanisms and Institutions',
    detail: 'Separation of Powers between various organs, Dispute Redressal Mechanisms and Institutions.',
    subtopics: ['Separation of Powers', 'Dispute Redressal Mechanisms & Institutions'],
    pdfSubjects: ['GS::Indian Polity'],
    inPdfPlan: true
  },
  {
    id: 'usyl_gs2_04',
    paper: 'Mains GS Paper II',
    unit: 'GS2.4',
    area: 'Comparison of the Indian Constitutional Scheme with that of Other Countries',
    detail: 'Comparison of the Indian Constitutional Scheme with that of Other Countries.',
    subtopics: ['Comparative Constitutions (UK, USA, France, Canada, etc.)'],
    pdfSubjects: ['GS::Indian Polity'],
    inPdfPlan: true
  },
  {
    id: 'usyl_gs2_05',
    paper: 'Mains GS Paper II',
    unit: 'GS2.5',
    area: 'Parliament and State Legislatures — Structure, Functioning, Conduct of Business, Powers & Privileges',
    detail: 'Parliament and State Legislatures — Structure, Functioning, Conduct of Business, Powers & Privileges and Issues Arising out of these.',
    subtopics: ['Structure & Functioning', 'Conduct of Business', 'Powers & Privileges', 'Legislative Issues'],
    pdfSubjects: ['GS::Indian Polity'],
    inPdfPlan: true
  },
  {
    id: 'usyl_gs2_06',
    paper: 'Mains GS Paper II',
    unit: 'GS2.6',
    area: 'Executive & Judiciary — Ministries/Departments; Pressure Groups & Formal/Informal Associations',
    detail: 'Structure, Organization and Functioning of the Executive and the Judiciary — Ministries and Departments of the Government; Pressure Groups and Formal/Informal Associations and their Role in the Polity.',
    subtopics: ['Executive & Judiciary', 'Ministries & Departments', 'Pressure Groups & Associations'],
    pdfSubjects: ['GS::Indian Polity'],
    inPdfPlan: true
  },
  {
    id: 'usyl_gs2_07',
    paper: 'Mains GS Paper II',
    unit: 'GS2.7',
    area: 'Salient Features of the Representation of People’s Act',
    detail: 'Salient Features of the Representation of People’s Act.',
    subtopics: ['RPA 1950 & 1951', 'Electoral Reforms & Disqualifications'],
    pdfSubjects: ['GS::Indian Polity'],
    inPdfPlan: true
  },
  {
    id: 'usyl_gs2_08',
    paper: 'Mains GS Paper II',
    unit: 'GS2.8',
    area: 'Appointment to various Constitutional Posts, Powers, Functions and Responsibilities of Constitutional Bodies',
    detail: 'Appointment to various Constitutional Posts, Powers, Functions and Responsibilities of various Constitutional Bodies.',
    subtopics: ['ECI, CAG, UPSC, Finance Commission, NCSC/NCST/NCBC'],
    pdfSubjects: ['GS::Indian Polity'],
    inPdfPlan: true
  },
  {
    id: 'usyl_gs2_09',
    paper: 'Mains GS Paper II',
    unit: 'GS2.9',
    area: 'Statutory, Regulatory and various Quasi-judicial Bodies',
    detail: 'Statutory, Regulatory and various Quasi-judicial Bodies.',
    subtopics: ['Statutory Bodies', 'Regulatory Authorities', 'Quasi-judicial Tribunals'],
    pdfSubjects: ['GS::Indian Polity', 'GS::Governance'],
    inPdfPlan: true
  },
  {
    id: 'usyl_gs2_10',
    paper: 'Mains GS Paper II',
    unit: 'GS2.10',
    area: 'Government Policies and Interventions for Development & Issues of Design and Implementation',
    detail: 'Government Policies and Interventions for Development in various sectors and Issues arising out of their Design and Implementation.',
    subtopics: ['Sectoral Development Policies', 'Design & Implementation Bottlenecks'],
    pdfSubjects: ['GS::Governance'],
    inPdfPlan: true
  },
  {
    id: 'usyl_gs2_11',
    paper: 'Mains GS Paper II',
    unit: 'GS2.11',
    area: 'Development Processes and the Development Industry — Role of NGOs, SHGs, Donors, Charities & Stakeholders',
    detail: 'Development Processes and the Development Industry — the Role of NGOs, SHGs, various groups and associations, donors, charities, institutional and other stakeholders.',
    subtopics: ['NGOs & SHGs', 'Civil Society Associations', 'Donors, Charities & Stakeholders'],
    pdfSubjects: ['GS::Governance', 'GS::Indian Society & Social Justice'],
    inPdfPlan: true
  },
  {
    id: 'usyl_gs2_12',
    paper: 'Mains GS Paper II',
    unit: 'GS2.12',
    area: 'Welfare Schemes for Vulnerable Sections (Centre & States) & Protective Laws/Institutions',
    detail: 'Welfare Schemes for Vulnerable Sections of the population by the Centre and States and the Performance of these Schemes; Mechanisms, Laws, Institutions and Bodies constituted for the Protection and Betterment of these Vulnerable Sections.',
    subtopics: ['Welfare Schemes & Performance', 'Protective Laws & Commissions'],
    pdfSubjects: ['GS::Indian Society & Social Justice'],
    inPdfPlan: true
  },
  {
    id: 'usyl_gs2_13',
    paper: 'Mains GS Paper II',
    unit: 'GS2.13',
    area: 'Issues Relating to Development and Management of Social Sector/Services (Health, Education, Human Resources)',
    detail: 'Issues Relating to Development and Management of Social Sector/Services relating to Health, Education, Human Resources.',
    subtopics: ['Health', 'Education', 'Human Resources'],
    pdfSubjects: ['GS::Indian Society & Social Justice'],
    inPdfPlan: true
  },
  {
    id: 'usyl_gs2_14',
    paper: 'Mains GS Paper II',
    unit: 'GS2.14',
    area: 'Issues relating to Poverty and Hunger',
    detail: 'Issues relating to Poverty and Hunger.',
    subtopics: ['Poverty Estimation & Alleviation', 'Food & Nutritional Security', 'Hunger Indices'],
    pdfSubjects: ['GS::Indian Society & Social Justice', 'GS::Indian Economy'],
    inPdfPlan: true
  },
  {
    id: 'usyl_gs2_15',
    paper: 'Mains GS Paper II',
    unit: 'GS2.15',
    area: 'Governance, Transparency & Accountability, E-governance, Citizens Charters & Institutional Measures',
    detail: 'Important Aspects of Governance, Transparency and Accountability, E-governance — applications, models, successes, limitations, and potential; Citizens Charters, Transparency & Accountability and institutional and other measures.',
    subtopics: ['Transparency & Accountability', 'E-governance Models & Potential', 'Citizens Charters'],
    pdfSubjects: ['GS::Governance'],
    inPdfPlan: true
  },
  {
    id: 'usyl_gs2_16',
    paper: 'Mains GS Paper II',
    unit: 'GS2.16',
    area: 'Role of Civil Services in a Democracy',
    detail: 'Role of Civil Services in a Democracy.',
    subtopics: ['Civil Services Reforms', 'Accountability & Democratic Role'],
    pdfSubjects: ['GS::Governance'],
    inPdfPlan: true
  },
  {
    id: 'usyl_gs2_17',
    paper: 'Mains GS Paper II',
    unit: 'GS2.17',
    area: 'India and its Neighbourhood – Relations',
    detail: 'India and its Neighbourhood – Relations.',
    subtopics: ['South Asian Neighbours', 'Neighbourhood First Policy', 'Border & Connectivity Ties'],
    pdfSubjects: [],
    inPdfPlan: false
  },
  {
    id: 'usyl_gs2_18',
    paper: 'Mains GS Paper II',
    unit: 'GS2.18',
    area: 'Bilateral, Regional and Global Groupings and Agreements involving India',
    detail: 'Bilateral, Regional and Global Groupings and Agreements involving India and/or affecting India’s interests.',
    subtopics: ['Bilateral Ties', 'Regional Blocs (BIMSTEC, ASEAN, SCO, QUAD, BRICS)', 'Global Agreements'],
    pdfSubjects: [],
    inPdfPlan: false
  },
  {
    id: 'usyl_gs2_19',
    paper: 'Mains GS Paper II',
    unit: 'GS2.19',
    area: 'Effect of Policies and Politics of Developed and Developing Countries on India’s interests, Indian Diaspora',
    detail: 'Effect of Policies and Politics of Developed and Developing Countries on India’s interests, Indian Diaspora.',
    subtopics: ['Global Geopolitics Impact on India', 'Indian Diaspora'],
    pdfSubjects: [],
    inPdfPlan: false
  },
  {
    id: 'usyl_gs2_20',
    paper: 'Mains GS Paper II',
    unit: 'GS2.20',
    area: 'Important International Institutions, agencies and fora – their Structure, Mandate',
    detail: 'Important International Institutions, agencies and fora – their Structure, Mandate.',
    subtopics: ['UN & Agencies', 'WTO, IMF, World Bank', 'Global Fora & Mandates'],
    pdfSubjects: [],
    inPdfPlan: false
  },

  /* =========================================================================
     MAINS GS PAPER III — Drishti IAS PDF pp. 12–13
     ========================================================================= */
  {
    id: 'usyl_gs3_01',
    paper: 'Mains GS Paper III',
    unit: 'GS3.1',
    area: 'Indian Economy — Planning, Mobilization of Resources, Growth, Development and Employment',
    detail: 'Indian Economy and issues relating to Planning, Mobilization of Resources, Growth, Development and Employment.',
    subtopics: ['Planning & NITI Aayog', 'Resource Mobilization', 'Growth, Development & Employment'],
    pdfSubjects: ['GS::Indian Economy'],
    inPdfPlan: true
  },
  {
    id: 'usyl_gs3_02',
    paper: 'Mains GS Paper III',
    unit: 'GS3.2',
    area: 'Inclusive Growth and issues arising from it',
    detail: 'Inclusive Growth and issues arising from it.',
    subtopics: ['Financial & Social Inclusion', 'Inequality & Structural Challenges'],
    pdfSubjects: ['GS::Indian Economy'],
    inPdfPlan: true
  },
  {
    id: 'usyl_gs3_03',
    paper: 'Mains GS Paper III',
    unit: 'GS3.3',
    area: 'Government Budgeting',
    detail: 'Government Budgeting.',
    subtopics: ['Union Budget Components', 'Fiscal Deficit & FRBM', 'Revenue vs Capital Expenditure'],
    pdfSubjects: ['GS::Indian Economy'],
    inPdfPlan: true
  },
  {
    id: 'usyl_gs3_04',
    paper: 'Mains GS Paper III',
    unit: 'GS3.4',
    area: 'Major Crops, Cropping Patterns, Irrigation Systems, Storage/Transport/Marketing & E-technology for Farmers',
    detail: 'Major Crops – Cropping Patterns in various parts of the country, – Different Types of Irrigation and Irrigation Systems; Storage, Transport and Marketing of Agricultural Produce and Issues and Related Constraints; E-technology in the aid of farmers.',
    subtopics: ['Cropping Patterns', 'Irrigation Systems', 'Agri Storage, Transport & Marketing', 'E-technology for Farmers'],
    pdfSubjects: ['GS::Indian Economy', 'GS::Geography'],
    inPdfPlan: true
  },
  {
    id: 'usyl_gs3_05',
    paper: 'Mains GS Paper III',
    unit: 'GS3.5',
    area: 'Farm Subsidies & MSP, Public Distribution System (PDS), Buffer Stocks & Food Security, Technology Missions, Animal-Rearing',
    detail: 'Issues related to Direct and Indirect Farm Subsidies and Minimum Support Prices; Public Distribution System – Objectives, Functioning, Limitations, Revamping; Issues of Buffer Stocks and Food Security; Technology Missions; Economics of Animal-Rearing.',
    subtopics: ['Direct/Indirect Farm Subsidies & MSP', 'PDS Functioning & Revamping', 'Buffer Stocks & Food Security', 'Technology Missions & Animal-Rearing'],
    pdfSubjects: ['GS::Indian Economy'],
    inPdfPlan: true
  },
  {
    id: 'usyl_gs3_06',
    paper: 'Mains GS Paper III',
    unit: 'GS3.6',
    area: 'Food Processing and Related Industries in India — Scope, Significance, Location, Upstream/Downstream & Supply Chain',
    detail: 'Food Processing and Related Industries in India – Scope and Significance, Location, Upstream and Downstream Requirements, Supply Chain Management.',
    subtopics: ['Scope & Significance', 'Location Factors', 'Upstream & Downstream Requirements', 'Supply Chain Management'],
    pdfSubjects: ['GS::Indian Economy'],
    inPdfPlan: true
  },
  {
    id: 'usyl_gs3_07',
    paper: 'Mains GS Paper III',
    unit: 'GS3.7',
    area: 'Land Reforms in India',
    detail: 'Land Reforms in India.',
    subtopics: ['Tenancy & Ceiling Reforms', 'Digitization of Land Records'],
    pdfSubjects: ['GS::Indian Economy'],
    inPdfPlan: true
  },
  {
    id: 'usyl_gs3_08',
    paper: 'Mains GS Paper III',
    unit: 'GS3.8',
    area: 'Effects of Liberalization on the Economy, Changes in Industrial Policy & Effects on Industrial Growth',
    detail: 'Effects of Liberalization on the Economy, Changes in Industrial Policy and their Effects on Industrial Growth.',
    subtopics: ['1991 LPG Reforms', 'Industrial Policy Evolution', 'Manufacturing & Industrial Growth'],
    pdfSubjects: ['GS::Indian Economy'],
    inPdfPlan: true
  },
  {
    id: 'usyl_gs3_09',
    paper: 'Mains GS Paper III',
    unit: 'GS3.9',
    area: 'Infrastructure: Energy, Ports, Roads, Airports, Railways etc.',
    detail: 'Infrastructure: Energy, Ports, Roads, Airports, Railways etc.',
    subtopics: ['Energy', 'Ports', 'Roads', 'Airports', 'Railways'],
    pdfSubjects: ['GS::Indian Economy'],
    inPdfPlan: true
  },
  {
    id: 'usyl_gs3_10',
    paper: 'Mains GS Paper III',
    unit: 'GS3.10',
    area: 'Investment Models',
    detail: 'Investment Models (PPP, BOT, HAM, EPC, Swiss Challenge, etc.).',
    subtopics: ['Public & Private Investment', 'PPP Models (BOT, HAM, EPC)'],
    pdfSubjects: ['GS::Indian Economy'],
    inPdfPlan: true
  },
  {
    id: 'usyl_gs3_11',
    paper: 'Mains GS Paper III',
    unit: 'GS3.11',
    area: 'Science and Technology — Developments and their Applications and Effects in Everyday Life',
    detail: 'Science and Technology – Developments and their Applications and Effects in Everyday Life.',
    subtopics: ['Applied Science & Tech', 'Everyday Life Impact'],
    pdfSubjects: ['GS::Science & Technology'],
    inPdfPlan: true
  },
  {
    id: 'usyl_gs3_12',
    paper: 'Mains GS Paper III',
    unit: 'GS3.12',
    area: 'Achievements of Indians in Science & Technology; Indigenization & Developing New Technology',
    detail: 'Achievements of Indians in Science & Technology; Indigenization of Technology and Developing New Technology.',
    subtopics: ['Indian S&T Achievements', 'Indigenization of Defence/Space/Tech'],
    pdfSubjects: ['GS::Science & Technology'],
    inPdfPlan: true
  },
  {
    id: 'usyl_gs3_13',
    paper: 'Mains GS Paper III',
    unit: 'GS3.13',
    area: 'Awareness in IT, Space, Computers, Robotics, Nano-tech, Bio-tech & Intellectual Property Rights (IPR)',
    detail: 'Awareness in the fields of IT, Space, Computers, Robotics, Nano-technology, Bio-technology and issues relating to Intellectual Property Rights.',
    subtopics: ['IT & Computers', 'Space Technology', 'Robotics & Nano-tech', 'Bio-technology', 'Intellectual Property Rights'],
    pdfSubjects: ['GS::Science & Technology'],
    inPdfPlan: true
  },
  {
    id: 'usyl_gs3_14',
    paper: 'Mains GS Paper III',
    unit: 'GS3.14',
    area: 'Conservation, Environmental Pollution and Degradation, Environmental Impact Assessment (EIA)',
    detail: 'Conservation, Environmental Pollution and Degradation, Environmental Impact Assessment.',
    subtopics: ['Biodiversity Conservation', 'Environmental Pollution & Degradation', 'Environmental Impact Assessment (EIA)'],
    pdfSubjects: ['GS::Environment & Ecology'],
    inPdfPlan: true
  },
  {
    id: 'usyl_gs3_15',
    paper: 'Mains GS Paper III',
    unit: 'GS3.15',
    area: 'Disaster and Disaster Management',
    detail: 'Disaster and Disaster Management.',
    subtopics: ['Natural & Man-made Disasters', 'NDMA Framework & Sendai Framework', 'Mitigation & Preparedness'],
    pdfSubjects: ['GS::Disaster Management'],
    inPdfPlan: true
  },
  {
    id: 'usyl_gs3_16',
    paper: 'Mains GS Paper III',
    unit: 'GS3.16',
    area: 'Linkages between Development and Spread of Extremism',
    detail: 'Linkages between Development and Spread of Extremism.',
    subtopics: ['Left-Wing Extremism (LWE)', 'Developmental Deficits & Insurgency'],
    pdfSubjects: ['GS::Internal Security'],
    inPdfPlan: true
  },
  {
    id: 'usyl_gs3_17',
    paper: 'Mains GS Paper III',
    unit: 'GS3.17',
    area: 'Role of External State and Non-state Actors in creating challenges to Internal Security',
    detail: 'Role of External State and Non-state Actors in creating challenges to Internal Security.',
    subtopics: ['External State Actors', 'Non-state & Proxy Actors'],
    pdfSubjects: ['GS::Internal Security'],
    inPdfPlan: true
  },
  {
    id: 'usyl_gs3_18',
    paper: 'Mains GS Paper III',
    unit: 'GS3.18',
    area: 'Communication Networks, Media & Social Networking in Internal Security; Cyber Security; Money-Laundering',
    detail: 'Challenges to Internal Security through Communication Networks, Role of Media and Social Networking Sites in Internal Security Challenges, Basics of Cyber Security; Money-Laundering and its prevention.',
    subtopics: ['Communication & Social Media Risks', 'Basics of Cyber Security', 'Money-Laundering & PMLA'],
    pdfSubjects: ['GS::Internal Security'],
    inPdfPlan: true
  },
  {
    id: 'usyl_gs3_19',
    paper: 'Mains GS Paper III',
    unit: 'GS3.19',
    area: 'Security Challenges & Management in Border Areas – Linkages of Organized Crime with Terrorism',
    detail: 'Security Challenges and their Management in Border Areas – Linkages of Organized Crime with Terrorism.',
    subtopics: ['Border Management (Land & Coastal)', 'Organized Crime–Terrorism Nexus'],
    pdfSubjects: ['GS::Internal Security'],
    inPdfPlan: true
  },
  {
    id: 'usyl_gs3_20',
    paper: 'Mains GS Paper III',
    unit: 'GS3.20',
    area: 'Various Security Forces and Agencies and their Mandate',
    detail: 'Various Security Forces and Agencies and their Mandate.',
    subtopics: ['CAPFs & Armed Forces', 'Intelligence & Investigation Agencies'],
    pdfSubjects: ['GS::Internal Security'],
    inPdfPlan: true
  },

  /* =========================================================================
     MAINS GS PAPER IV — Drishti IAS PDF pp. 14–15
     ========================================================================= */
  {
    id: 'usyl_gs4_01',
    paper: 'Mains GS Paper IV',
    unit: 'GS4.1',
    area: 'Ethics and Human Interface & Human Values (Leaders, Reformers, Family, Society & Educational Institutions)',
    detail: 'Ethics and Human Interface: Essence, Determinants and Consequences of Ethics in Human Actions; Dimensions of Ethics; Ethics in Private and Public Relationships. Human Values — Lessons from the Lives and Teachings of Great Leaders, Reformers and Administrators; Role of Family, Society and Educational Institutions in Inculcating Values.',
    subtopics: ['Essence, Determinants & Consequences', 'Private & Public Relationships', 'Great Leaders, Reformers & Administrators', 'Role of Family, Society & Schools'],
    pdfSubjects: ['GS::Ethics'],
    inPdfPlan: true
  },
  {
    id: 'usyl_gs4_02',
    paper: 'Mains GS Paper IV',
    unit: 'GS4.2',
    area: 'Attitude — Content, Structure, Function, Thought & Behaviour, Moral & Political Attitudes, Social Influence & Persuasion',
    detail: 'Attitude: Content, Structure, Function; its Influence and Relation with Thought and Behaviour; Moral and Political Attitudes; Social Influence and Persuasion.',
    subtopics: ['Content, Structure & Function', 'Thought & Behaviour', 'Moral & Political Attitudes', 'Social Influence & Persuasion'],
    pdfSubjects: ['GS::Ethics'],
    inPdfPlan: true
  },
  {
    id: 'usyl_gs4_03',
    paper: 'Mains GS Paper IV',
    unit: 'GS4.3',
    area: 'Aptitude and Foundational Values for Civil Service (Integrity, Impartiality, Objectivity, Empathy, Compassion)',
    detail: 'Aptitude and Foundational Values for Civil Service, Integrity, Impartiality and Non-partisanship, Objectivity, Dedication to Public Service, Empathy, Tolerance and Compassion towards the weaker-sections.',
    subtopics: ['Integrity & Objectivity', 'Impartiality & Non-partisanship', 'Dedication to Public Service', 'Empathy, Tolerance & Compassion'],
    pdfSubjects: ['GS::Ethics'],
    inPdfPlan: true
  },
  {
    id: 'usyl_gs4_04',
    paper: 'Mains GS Paper IV',
    unit: 'GS4.4',
    area: 'Emotional Intelligence — Concepts, Utilities and Application in Administration and Governance',
    detail: 'Emotional Intelligence — Concepts, and their Utilities and Application in Administration and Governance.',
    subtopics: ['EI Concepts', 'Application in Administration & Governance'],
    pdfSubjects: ['GS::Ethics'],
    inPdfPlan: true
  },
  {
    id: 'usyl_gs4_05',
    paper: 'Mains GS Paper IV',
    unit: 'GS4.5',
    area: 'Contributions of Moral Thinkers and Philosophers from India and World',
    detail: 'Contributions of Moral Thinkers and Philosophers from India and World.',
    subtopics: ['Indian Moral Thinkers', 'Western & World Philosophers'],
    pdfSubjects: ['GS::Ethics'],
    inPdfPlan: true
  },
  {
    id: 'usyl_gs4_06',
    paper: 'Mains GS Paper IV',
    unit: 'GS4.6',
    area: 'Public/Civil Service Values & Ethics in Public Administration; Ethical Dilemmas, Laws/Conscience, Corporate Governance',
    detail: 'Public/Civil Service Values and Ethics in Public Administration: Status and Problems; Ethical Concerns and Dilemmas in Government and Private Institutions; Laws, Rules, Regulations and Conscience as Sources of Ethical Guidance; Accountability and Ethical Governance; Strengthening of Ethical and Moral Values in Governance; Ethical Issues in International Relations and Funding; Corporate Governance.',
    subtopics: ['Ethical Dilemmas (Govt & Private)', 'Laws, Rules & Conscience', 'Accountability & Ethical Governance', 'IR Funding Ethics & Corporate Governance'],
    pdfSubjects: ['GS::Ethics'],
    inPdfPlan: true
  },
  {
    id: 'usyl_gs4_07',
    paper: 'Mains GS Paper IV',
    unit: 'GS4.7',
    area: 'Probity in Governance — Public Service, Transparency, RTI, Codes of Ethics/Conduct, Citizen’s Charters, Corruption',
    detail: 'Probity in Governance: Concept of Public Service; Philosophical Basis of Governance and Probity; Information Sharing and Transparency in Government, Right to Information, Codes of Ethics, Codes of Conduct, Citizen’s Charters, Work Culture, Quality of Service Delivery, Utilization of Public Funds, Challenges of Corruption.',
    subtopics: ['Philosophical Basis of Probity', 'RTI & Information Sharing', 'Codes of Ethics & Conduct', 'Citizen’s Charters & Work Culture', 'Public Funds & Corruption'],
    pdfSubjects: ['GS::Ethics'],
    inPdfPlan: true
  },
  {
    id: 'usyl_gs4_08',
    paper: 'Mains GS Paper IV',
    unit: 'GS4.8',
    area: 'Case Studies on above issues',
    detail: 'Case Studies on above issues (stakeholder analysis, ethical dilemmas & administrative decision-making).',
    subtopics: ['Administrative Case Studies', 'Ethical Dilemma Frameworks'],
    pdfSubjects: ['GS::Ethics'],
    inPdfPlan: true
  },

  /* =========================================================================
     MATHEMATICS OPTIONAL PAPER I — NEXT IAS Syllabus PDF (Units 1–6)
     ========================================================================= */
  {
    id: 'usyl_m1_01',
    paper: 'Maths Optional Paper I',
    unit: 'Unit 1',
    area: '1. Linear Algebra',
    detail: 'Vector spaces over R and C, linear dependence and independence, subspaces, bases, dimension; Linear transformations, rank and nullity, matrix of a linear transformation. Algebra of Matrices; Row and column reduction, Echelon form, congruences and similarity; Rank of a matrix; Inverse of a matrix; Solution of system of linear equations; Eigenvalues and eigenvectors, characteristic polynomial, Cayley-Hamilton theorem, Symmetric, skew-symmetric, Hermitian, skew-Hermitian, orthogonal and unitary matrices and their eigenvalues.',
    subtopics: [
      'Vector spaces over R & C, bases, dimension',
      'Linear transformations, rank & nullity',
      'Algebra of Matrices, Echelon form, rank, inverse',
      'System of linear equations',
      'Eigenvalues, eigenvectors, Cayley-Hamilton theorem',
      'Symmetric, Hermitian, orthogonal & unitary matrices'
    ],
    pdfSubjects: ['Maths::Linear Algebra foundations'],
    inPdfPlan: true
  },
  {
    id: 'usyl_m1_02',
    paper: 'Maths Optional Paper I',
    unit: 'Unit 2',
    area: '2. Calculus',
    detail: 'Real numbers, functions of a real variable, limits, continuity, differentiability, mean value theorem, Taylor’s theorem with remainders, indeterminate forms, maxima and minima, asymptotes; Curve tracing; Functions of two or three variables: limits, continuity, partial derivatives, maxima and minima, Lagrange’s method of multipliers, Jacobian. Riemann’s definition of definite integrals; Indefinite integrals; Infinite and improper integrals; Double and triple integrals (evaluation techniques only); Areas, surface and volumes.',
    subtopics: [
      'Limits, continuity, differentiability, MVT, Taylor’s theorem',
      'Indeterminate forms, maxima/minima, asymptotes, curve tracing',
      'Functions of 2–3 variables, partial derivatives, Lagrange multipliers, Jacobian',
      'Riemann definite integrals, indefinite & improper integrals',
      'Double & triple integrals; areas, surfaces & volumes'
    ],
    pdfSubjects: ['Maths::CH04 Differential Calculus', 'Maths::CH05 Integral Calculus'],
    inPdfPlan: true
  },
  {
    id: 'usyl_m1_03',
    paper: 'Maths Optional Paper I',
    unit: 'Unit 3',
    area: '3. Analytic Geometry',
    detail: 'Cartesian and polar coordinates in three dimensions, second degree equations in three variables, reduction to canonical forms, straight lines, shortest distance between two skew lines; Plane, sphere, cone, cylinder, paraboloid, ellipsoid, hyperboloid of one and two sheets and their properties.',
    subtopics: [
      'Cartesian & polar coordinates in 3D',
      'Second degree equations & reduction to canonical forms',
      'Straight lines & shortest distance between skew lines',
      'Plane, sphere, cone, cylinder',
      'Paraboloid, ellipsoid, hyperboloid (1 & 2 sheets)'
    ],
    pdfSubjects: ['Maths::Analytic Geometry'],
    inPdfPlan: true
  },
  {
    id: 'usyl_m1_04',
    paper: 'Maths Optional Paper I',
    unit: 'Unit 4',
    area: '4. Ordinary Differential Equations',
    detail: 'Formulation of differential equations; Equations of first order and first degree, integrating factor; Orthogonal trajectory; Equations of first order but not of first degree, Clairaut’s equation, singular solution. Second and higher order linear equations with constant coefficients, complementary function, particular integral and general solution. Second order linear equations with variable coefficients, Euler-Cauchy equation; Determination of complete solution when one solution is known using method of variation of parameters. Laplace and Inverse Laplace transforms and their properties; Laplace transforms of elementary functions. Application to initial value problems for 2nd order linear equations with constant coefficients.',
    subtopics: [
      '1st order & 1st degree, integrating factor, orthogonal trajectories',
      '1st order higher degree, Clairaut’s equation, singular solution',
      'Higher order linear ODEs with constant coefficients (CF & PI)',
      'Variable coefficients, Euler-Cauchy, variation of parameters',
      'Laplace & Inverse Laplace transforms; IVPs for 2nd order ODEs'
    ],
    pdfSubjects: ['Maths::Ordinary Differential Equations'],
    inPdfPlan: true
  },
  {
    id: 'usyl_m1_05',
    paper: 'Maths Optional Paper I',
    unit: 'Unit 5',
    area: '5. Dynamics & Statics',
    detail: 'Rectilinear motion, simple harmonic motion, motion in a plane, projectiles; constrained motion; Work and energy, conservation of energy; Kepler’s laws, orbits under central forces. Equilibrium of a system of particles; Work and potential energy, friction; common catenary; Principle of virtual work; Stability of equilibrium, equilibrium of forces in three dimensions.',
    subtopics: [
      'Rectilinear motion, SHM, plane motion, projectiles, constrained motion',
      'Work, energy, conservation of energy',
      'Kepler’s laws & central force orbits',
      'Equilibrium of particles, friction, common catenary',
      'Principle of virtual work, stability, 3D equilibrium of forces'
    ],
    pdfSubjects: ['Maths::Dynamics and Motion', 'Maths::Statics'],
    inPdfPlan: true
  },
  {
    id: 'usyl_m1_06',
    paper: 'Maths Optional Paper I',
    unit: 'Unit 6',
    area: '6. Vector Analysis',
    detail: 'Scalar and vector fields, differentiation of vector field of a scalar variable; Gradient, divergence and curl in cartesian and cylindrical coordinates; Higher order derivatives; Vector identities and vector equations. Application to geometry: Curves in space, Curvature and torsion; Serret-Frenet’s formulae. Gauss and Stokes’ theorems, Green’s identities.',
    subtopics: [
      'Scalar & vector fields, differentiation',
      'Gradient, divergence & curl (Cartesian & cylindrical)',
      'Vector identities & vector equations',
      'Space curves, curvature, torsion, Serret-Frenet formulae',
      'Gauss, Stokes’ theorems & Green’s identities'
    ],
    pdfSubjects: ['Maths::Vector Calculus bridge', 'Maths::CH06 Vector Calculus'],
    inPdfPlan: true
  },

  /* =========================================================================
     MATHEMATICS OPTIONAL PAPER II — NEXT IAS Syllabus PDF (Units 1–7)
     ========================================================================= */
  {
    id: 'usyl_m2_01',
    paper: 'Maths Optional Paper II',
    unit: 'Unit 1',
    area: '1. Algebra',
    detail: 'Groups, subgroups, cyclic groups, cosets, Lagrange’s Theorem, normal subgroups, quotient groups, homomorphism of groups, basic isomorphism theorems, permutation groups, Cayley’s theorem. Rings, subrings and ideals, homomorphisms of rings; Integral domains, principal ideal domains, Euclidean domains and unique factorization domains; Fields, quotient fields.',
    subtopics: [
      'Groups, subgroups, cyclic groups, cosets, Lagrange’s Theorem',
      'Normal subgroups, quotient groups, homomorphisms & isomorphism theorems',
      'Permutation groups & Cayley’s theorem',
      'Rings, subrings, ideals & ring homomorphisms',
      'ID, PID, ED, UFD, Fields & quotient fields'
    ],
    pdfSubjects: ['Maths::Number Theory and Modern Algebra'],
    inPdfPlan: true
  },
  {
    id: 'usyl_m2_02',
    paper: 'Maths Optional Paper II',
    unit: 'Unit 2',
    area: '2. Real Analysis',
    detail: 'Real number system as an ordered field with least upper bound property; Sequences, limit of a sequence, Cauchy sequence, completeness of real line; Series and its convergence, absolute and conditional convergence of series of real and complex terms, rearrangement of series. Continuity and uniform continuity of functions, properties of continuous functions on compact sets. Riemann integral, improper integrals; Fundamental theorems of integral calculus. Uniform convergence, continuity, differentiability and integrability for sequences and series of functions; Partial derivatives of functions of several (two or three) variables, maxima and minima.',
    subtopics: [
      'Ordered field & LUB property, sequences, Cauchy sequences, completeness',
      'Series convergence (absolute/conditional), rearrangement',
      'Continuity, uniform continuity & compact sets',
      'Riemann & improper integrals, fundamental theorems',
      'Uniform convergence of sequences & series of functions',
      'Partial derivatives & maxima/minima of multivariable functions'
    ],
    pdfSubjects: ['Maths::Real Analysis'],
    inPdfPlan: true
  },
  {
    id: 'usyl_m2_03',
    paper: 'Maths Optional Paper II',
    unit: 'Unit 3',
    area: '3. Complex Analysis',
    detail: 'Analytic functions, Cauchy-Riemann equations, Cauchy’s theorem, Cauchy’s integral formula, power series representation of an analytic function, Taylor’s series; Singularities; Laurent’s series; Cauchy’s residue theorem; Contour integration.',
    subtopics: [
      'Analytic functions & Cauchy-Riemann equations',
      'Cauchy’s theorem & Cauchy’s integral formula',
      'Power series & Taylor’s series',
      'Singularities & Laurent’s series',
      'Cauchy’s residue theorem & Contour integration'
    ],
    pdfSubjects: ['Maths::Complex Analysis'],
    inPdfPlan: true
  },
  {
    id: 'usyl_m2_04',
    paper: 'Maths Optional Paper II',
    unit: 'Unit 4',
    area: '4. Linear Programming',
    detail: 'Linear programming problems, basic solution, basic feasible solution and optimal solution; Graphical method and simplex method of solutions; Duality. Transportation and assignment problems.',
    subtopics: [
      'LPP formulation, basic, feasible & optimal solutions',
      'Graphical method & Simplex method',
      'Duality',
      'Transportation & Assignment problems'
    ],
    pdfSubjects: ['Maths::Linear Programming'],
    inPdfPlan: true
  },
  {
    id: 'usyl_m2_05',
    paper: 'Maths Optional Paper II',
    unit: 'Unit 5',
    area: '5. Partial Differential Equations',
    detail: 'Family of surfaces in three dimensions and formulation of partial differential equations; Solution of quasilinear partial differential equations of the first order, Cauchy’s method of characteristics; Linear partial differential equations of the second order with constant coefficients, canonical form; Equation of a vibrating string, heat equation, Laplace equation and their solutions.',
    subtopics: [
      'Family of surfaces in 3D & PDE formulation',
      '1st order quasilinear PDEs & Cauchy’s method of characteristics',
      '2nd order linear PDEs with constant coefficients & canonical form',
      'Vibrating string (wave), heat & Laplace equations'
    ],
    pdfSubjects: ['Maths::Partial Differential Equations'],
    inPdfPlan: true
  },
  {
    id: 'usyl_m2_06a',
    paper: 'Maths Optional Paper II',
    unit: 'Unit 6A',
    area: '6A. Numerical Analysis',
    detail: 'Numerical methods: Solution of algebraic and transcendental equations of one variable by bisection, Regula-Falsi and Newton-Raphson methods; solution of system of linear equations by Gaussian elimination and Gauss-Jordan (direct), Gauss-Seidel (iterative) methods. Newton’s (forward and backward) interpolation, Lagrange’s interpolation. Numerical integration: Trapezoidal rule, Simpson’s rules, Gaussian quadrature formula. Numerical solution of ordinary differential equations: Euler and Runge-Kutta methods.',
    subtopics: [
      'Roots: Bisection, Regula-Falsi, Newton-Raphson',
      'Linear systems: Gaussian elimination, Gauss-Jordan, Gauss-Seidel',
      'Interpolation: Newton forward/backward, Lagrange',
      'Numerical integration: Trapezoidal, Simpson’s, Gaussian quadrature',
      'Numerical ODEs: Euler & Runge-Kutta methods'
    ],
    pdfSubjects: ['Maths::Numerical Analysis'],
    inPdfPlan: true
  },
  {
    id: 'usyl_m2_06b',
    paper: 'Maths Optional Paper II',
    unit: 'Unit 6B',
    area: '6B. Computer Programming (Part of Unit 6)',
    detail: 'Binary system; Arithmetic and logical operations on numbers; Octal and Hexadecimal systems; Conversion to and from decimal systems; Algebra of binary numbers. Elements of computer systems and concept of memory; Basic logic gates and truth tables, Boolean algebra, normal forms. Representation of unsigned integers, signed integers and reals, double precision reals and long integers. Algorithms and flow charts for solving numerical analysis problems.',
    subtopics: [
      'Binary, Octal, Hexadecimal & Decimal conversions; binary algebra',
      'Computer systems & memory concepts',
      'Logic gates, truth tables, Boolean algebra & normal forms',
      'Signed/unsigned integers, reals, double precision & long integers',
      'Algorithms & flowcharts for numerical analysis problems'
    ],
    pdfSubjects: [],
    inPdfPlan: false
  },
  {
    id: 'usyl_m2_07',
    paper: 'Maths Optional Paper II',
    unit: 'Unit 7',
    area: '7. Mechanics and Fluid Dynamics',
    detail: 'Generalized coordinates; D’Alembert’s principle and Lagrange’s equations; Hamilton equations; Moment of inertia; Motion of rigid bodies in two dimensions. Equation of continuity; Euler’s equation of motion for inviscid flow; Stream-lines, path of a particle; Potential flow; Two-dimensional and axisymmetric motion; Sources and sinks, vortex motion; Navier-Stokes equation for a viscous fluid.',
    subtopics: [
      'Generalized coordinates, D’Alembert’s principle, Lagrange’s & Hamilton equations',
      'Moment of inertia & 2D rigid body motion',
      'Equation of continuity & Euler’s equation (inviscid flow)',
      'Streamlines, particle paths, potential flow',
      '2D & axisymmetric motion, sources/sinks, vortex motion',
      'Navier-Stokes equation for viscous fluid'
    ],
    pdfSubjects: ['Maths::Fluid Dynamics', 'Maths::Dynamics and Motion'],
    inPdfPlan: true
  }
];
