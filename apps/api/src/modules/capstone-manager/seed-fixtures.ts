export interface SeedArchivedProjectFixture {
  title: string;
  abstract: string;
  domainName: string;
  projectYear: number;
  tools: string;
  results: string;
  limitations: string;
  futureWork: string;
  reportUrl: string;
  githubUrl: string;
  technologies: string[];
  supervisorEmail: string;
}

export const SEED_DOMAINS = [
  'Artificial Intelligence',
  'Software Engineering',
  'Networking',
  'Data Science',
  'Cybersecurity',
] as const;

export const SEED_TECHNOLOGIES = [
  'TypeScript',
  'React',
  'Node.js',
  'MySQL',
  'Python',
  'TensorFlow',
  'PyTorch',
  'Docker',
  'Flutter',
  'PostgreSQL',
] as const;

export const SEED_ARCHIVED_PROJECTS: SeedArchivedProjectFixture[] = [
  {
    title: 'Dhaka Traffic Congestion Predictor using Spatio-Temporal Graph Networks',
    abstract:
      'Predicts short-term traffic bottlenecks at major Dhaka intersections using road sensor telemetry and weather feeds.',
    domainName: 'Artificial Intelligence',
    projectYear: 2025,
    tools: 'Python, TensorFlow, FastAPI, Leaflet',
    results: 'Achieved 87.4% 30-minute congestion classification accuracy across 18 intersections.',
    limitations: 'Trained mostly on daytime sensor logs; monsoon-season camera occlusion reduced accuracy.',
    futureWork: 'Integrate real-time bus GPS feeds and nighttime infrared camera calibration.',
    reportUrl: 'https://example.com/reports/capstone-01.pdf',
    githubUrl: 'https://github.com/example/dhaka-traffic-gnn',
    technologies: ['Python', 'TensorFlow'],
    supervisorEmail: 'farhana.rahman@ewubd.edu',
  },
  {
    title: 'Automated Bangla Handwritten Prescription OCR and Medicine Matcher',
    abstract:
      'Extracts medicine names and dosage schedules from handwritten clinical prescriptions in English and Bangla.',
    domainName: 'Artificial Intelligence',
    projectYear: 2025,
    tools: 'Python, PyTorch, OpenCV, React',
    results: 'Recognized 82% of top-200 local pharmaceutical brand names on test prescriptions.',
    limitations: 'Struggles with overlapping doctor signatures and low-resolution mobile camera captures.',
    futureWork: 'Add pharmacy barcode verification and on-device mobile quantization.',
    reportUrl: 'https://example.com/reports/capstone-02.pdf',
    githubUrl: 'https://github.com/example/bangla-rx-ocr',
    technologies: ['Python', 'PyTorch', 'React'],
    supervisorEmail: 'farhana.rahman@ewubd.edu',
  },
  {
    title: 'Campus Energy Microgrid Fault Detection with Edge IoT Nodes',
    abstract:
      'Monitors power factor, voltage sag, and harmonic distortion across academic building feeders in real time.',
    domainName: 'Networking',
    projectYear: 2024,
    tools: 'ESP32, MQTT, Node.js, MySQL',
    results: 'Detected simulated breaker anomalies within 1.8 seconds over local campus Wi-Fi.',
    limitations: 'Lacks LoRaWAN backup when campus Wi-Fi access points experience power loss.',
    futureWork: 'Add solar-battery backup nodes and automated load-shedding relay integration.',
    reportUrl: 'https://example.com/reports/capstone-03.pdf',
    githubUrl: 'https://github.com/example/campus-microgrid-iot',
    technologies: ['Node.js', 'MySQL'],
    supervisorEmail: 'mahmudul.hasan@ewubd.edu',
  },
  {
    title: 'Microservice API Contract Drift Detector for CI/CD Pipelines',
    abstract:
      'Detects breaking OpenAPI schema changes between backend services and frontend consumers before deployment.',
    domainName: 'Software Engineering',
    projectYear: 2025,
    tools: 'TypeScript, Node.js, React, Docker',
    results: 'Flagged 100% of breaking field removals across 24 test pull requests in under 4 seconds.',
    limitations: 'Supports REST OpenAPI 3.x only; GraphQL and gRPC protobufs are not parsed.',
    futureWork: 'Add GraphQL schema diffing and automated PR inline annotations.',
    reportUrl: 'https://example.com/reports/capstone-04.pdf',
    githubUrl: 'https://github.com/example/api-contract-drift',
    technologies: ['TypeScript', 'Node.js', 'React', 'Docker'],
    supervisorEmail: 'mahmudul.hasan@ewubd.edu',
  },
  {
    title: 'Phishing URL and Homograph Domain Scanner for University Mailboxes',
    abstract:
      'Classifies suspicious campus phishing URLs using lexical entropy, WHOIS age, and Unicode homograph checks.',
    domainName: 'Cybersecurity',
    projectYear: 2025,
    tools: 'Python, FastAPI, React, PostgreSQL',
    results: 'Achieved 94.1% precision and 1.2% false-positive rate on 5,000 labeled links.',
    limitations: 'Shortened URLs behind multi-hop redirects required synchronous lookup timeouts.',
    futureWork: 'Build browser extension caching and asynchronous sandbox detonation.',
    reportUrl: 'https://example.com/reports/capstone-05.pdf',
    githubUrl: 'https://github.com/example/campus-phish-guard',
    technologies: ['Python', 'React', 'PostgreSQL'],
    supervisorEmail: 'farhana.rahman@ewubd.edu',
  },
  {
    title: 'Rice Leaf Disease Triage App for Rural Farmers with Offline Inference',
    abstract:
      'Diagnoses blast, brown spot, and bacterial blight from smartphone leaf photos without internet connectivity.',
    domainName: 'Artificial Intelligence',
    projectYear: 2024,
    tools: 'Flutter, TensorFlow Lite, Python',
    results: 'Ran inference in 140 ms on mid-range Android phones with 89% validation accuracy.',
    limitations: 'Accuracy drops significantly under harsh noon glare or mixed multi-disease leaves.',
    futureWork: 'Collect multi-region wet-season imagery and add Bangla voice guidance.',
    reportUrl: 'https://example.com/reports/capstone-06.pdf',
    githubUrl: 'https://github.com/example/rice-leaf-tflite',
    technologies: ['Flutter', 'TensorFlow', 'Python'],
    supervisorEmail: 'farhana.rahman@ewubd.edu',
  },
  {
    title: 'Software-Defined Campus SDN Load Balancer for Lab Exam Peaks',
    abstract:
      'Dynamically reroutes lab examination subnet traffic across redundant gateway links using Mininet and Ryu.',
    domainName: 'Networking',
    projectYear: 2023,
    tools: 'Python, Mininet, OpenFlow, Docker',
    results: 'Reduced packet loss by 41% during simulated 800-client lab submission bursts.',
    limitations: 'Evaluated in Mininet emulation rather than physical campus core switches.',
    futureWork: 'Validate on hardware OpenFlow switches and add P4 telemetry.',
    reportUrl: 'https://example.com/reports/capstone-07.pdf',
    githubUrl: 'https://github.com/example/sdn-exam-balancer',
    technologies: ['Python', 'Docker'],
    supervisorEmail: 'mahmudul.hasan@ewubd.edu',
  },
  {
    title: 'Student Dropout Early-Warning Dashboard Using LMS Engagement Signals',
    abstract:
      'Identifies at-risk undergraduate students early in the semester from attendance and assignment submission trends.',
    domainName: 'Data Science',
    projectYear: 2024,
    tools: 'Python, Scikit-Learn, React, MySQL',
    results: 'Reached 0.84 ROC-AUC by week 6 on anonymized historical course cohorts.',
    limitations: 'Cold-start problem for first-semester freshmen without prior GPA records.',
    futureWork: 'Incorporate advisor intervention notes and fairness auditing across departments.',
    reportUrl: 'https://example.com/reports/capstone-08.pdf',
    githubUrl: 'https://github.com/example/student-early-warning',
    technologies: ['Python', 'React', 'MySQL'],
    supervisorEmail: 'farhana.rahman@ewubd.edu',
  },
  {
    title: 'Zero-Trust Role-Based Document Vault for Academic Committees',
    abstract:
      'Provides end-to-end encrypted PDF sharing with expiring watermarks and immutable audit trails for thesis committees.',
    domainName: 'Cybersecurity',
    projectYear: 2024,
    tools: 'TypeScript, Node.js, React, MySQL',
    results: 'Verified zero plaintext document leaks on disk and sub-100ms audit log verification.',
    limitations: 'Key rotation requires manual re-encryption of active committee folders.',
    futureWork: 'Implement envelope key wrapping and hardware security key WebAuthn MFA.',
    reportUrl: 'https://example.com/reports/capstone-09.pdf',
    githubUrl: 'https://github.com/example/committee-doc-vault',
    technologies: ['TypeScript', 'Node.js', 'React', 'MySQL'],
    supervisorEmail: 'mahmudul.hasan@ewubd.edu',
  },
  {
    title: 'Automated Unit Test Generation Assistant for TypeScript Express APIs',
    abstract:
      'Parses Express route handlers and Zod schemas to scaffold Vitest integration tests automatically.',
    domainName: 'Software Engineering',
    projectYear: 2025,
    tools: 'TypeScript, Node.js, Vitest',
    results: 'Generated valid positive and boundary test suites covering 78% of controller branches.',
    limitations: 'Cannot infer complex multi-step database transaction side effects automatically.',
    futureWork: 'Add database seed fixture synthesis and stateful flow chaining.',
    reportUrl: 'https://example.com/reports/capstone-10.pdf',
    githubUrl: 'https://github.com/example/express-test-synth',
    technologies: ['TypeScript', 'Node.js'],
    supervisorEmail: 'mahmudul.hasan@ewubd.edu',
  },
  {
    title: 'Air Quality Index Forecasting Across Dhaka Stations with LSTM Ensembles',
    abstract:
      'Forecasts 24-hour PM2.5 concentrations using historical meteorological and brick-kiln seasonal features.',
    domainName: 'Data Science',
    projectYear: 2023,
    tools: 'Python, PyTorch, PostgreSQL',
    results: 'Outperformed baseline ARIMA RMSE by 23% during winter dry-season spikes.',
    limitations: 'Missing sensor readings during prolonged power outages caused interpolation drift.',
    futureWork: 'Fuse satellite aerosol optical depth data for spatial gap filling.',
    reportUrl: 'https://example.com/reports/capstone-11.pdf',
    githubUrl: 'https://github.com/example/dhaka-aqi-lstm',
    technologies: ['Python', 'PyTorch', 'PostgreSQL'],
    supervisorEmail: 'farhana.rahman@ewubd.edu',
  },
  {
    title: 'Accessible Bangla Screen-Reader Friendly University Timetable Builder',
    abstract:
      'Lets students construct clash-free course schedules with full WCAG 2.1 AA keyboard and Bangla ARIA support.',
    domainName: 'Software Engineering',
    projectYear: 2024,
    tools: 'React, TypeScript, MySQL',
    results: 'Passed NVDA and VoiceOver walkthroughs across 100% of schedule conflict flows.',
    limitations: 'Does not sync live seat counts automatically with legacy registration exports.',
    futureWork: 'Add iCal export and automated prerequisite graph validation.',
    reportUrl: 'https://example.com/reports/capstone-12.pdf',
    githubUrl: 'https://github.com/example/wcag-timetable-ewu',
    technologies: ['React', 'TypeScript', 'MySQL'],
    supervisorEmail: 'mahmudul.hasan@ewubd.edu',
  },
  {
    title: 'Container Image Vulnerability & SBOM Gate for Student Cloud Projects',
    abstract:
      'Scans student Dockerfiles and built containers for critical CVEs and exposed secrets before staging deploy.',
    domainName: 'Cybersecurity',
    projectYear: 2025,
    tools: 'Docker, Node.js, TypeScript, PostgreSQL',
    results: 'Blocked 96% of seeded vulnerable base images and hardcoded API keys in pipeline tests.',
    limitations: 'Static rule scanner occasionally flags mock test tokens in fixture files.',
    futureWork: 'Support inline signed allowlists and multi-architecture manifest scanning.',
    reportUrl: 'https://example.com/reports/capstone-13.pdf',
    githubUrl: 'https://github.com/example/sbom-gate',
    technologies: ['Docker', 'Node.js', 'TypeScript', 'PostgreSQL'],
    supervisorEmail: 'mahmudul.hasan@ewubd.edu',
  },
  {
    title: 'Low-Bandwidth WebRTC Classroom Whiteboard for Rural Remote Tutoring',
    abstract:
      'Synchronizes vector strokes and compressed audio over unstable 3G links using adaptive bitrate control.',
    domainName: 'Networking',
    projectYear: 2024,
    tools: 'TypeScript, React, Node.js, WebRTC',
    results: 'Maintained readable whiteboard sync under 180 kbps throttled 3G simulation.',
    limitations: 'Group sessions above 12 participants degraded mesh peer CPU usage.',
    futureWork: 'Introduce a lightweight SFU relay and offline stroke replay buffer.',
    reportUrl: 'https://example.com/reports/capstone-14.pdf',
    githubUrl: 'https://github.com/example/lowbw-whiteboard',
    technologies: ['TypeScript', 'React', 'Node.js'],
    supervisorEmail: 'mahmudul.hasan@ewubd.edu',
  },
  {
    title: 'Bangla-English Bilingual Academic Plagiarism & Citation Helper',
    abstract:
      'Detects n-gram overlap and verifies IEEE/APA reference formatting across mixed Bangla-English drafts.',
    domainName: 'Data Science',
    projectYear: 2025,
    tools: 'Python, React, Node.js, MySQL',
    results: 'Identified paraphrased cross-section overlaps with 85% recall on benchmark essays.',
    limitations: 'Cross-lingual Bangla-to-English translated plagiarism is not detected without embeddings.',
    futureWork: 'Add multilingual sentence-transformer embeddings for cross-language matching.',
    reportUrl: 'https://example.com/reports/capstone-15.pdf',
    githubUrl: 'https://github.com/example/bilingual-citation-helper',
    technologies: ['Python', 'React', 'Node.js', 'MySQL'],
    supervisorEmail: 'farhana.rahman@ewubd.edu',
  },
];
