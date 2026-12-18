// ─────────────────────────────────────────────────────────────────────
//  EVERYTHING ON THE SITE COMES FROM THIS FILE.
//  Taken from the previous portfolio (mpremportfolio2610.netlify.app); edit freely.
//  Images live in /public: certificates in /public/certificates.
// ─────────────────────────────────────────────────────────────────────

export const me = {
  name: 'Prem M',
  title: 'Prem',                                 // the big glass word in the storm
  role: 'AI Product Engineer',
  roles: ['AI Product Engineer', 'Full Stack Developer', 'UI/UX Designer'],
  resume: '/resume.pdf',
  email: '',                                     // add an address to show an email button in Contact
  socials: [
    { label: 'LinkedIn', url: 'https://www.linkedin.com/in/m-prem/' },
    { label: 'GitHub', url: 'https://github.com/premwizard' },
    { label: 'X', url: 'https://x.com/MPrem2222' },
    { label: 'YouTube', url: 'https://www.youtube.com/@InfinityAILabs-c7b' },
  ],
};

// About. The statement fills in word by word; wrap words in *stars* to make them glow.
export const about = {
  statement: 'AI Product Engineer crafting *intelligent,* *scalable,* and *user-centered* full-stack systems.',
  paragraphs: [
    "Hi, I'm Prem M, a Computer Science and Technology graduate from SNS College of Engineering, currently working as an AI Engineer at Courserev.ai. I work at the intersection of AI product engineering, full-stack development, and UI/UX design, with a focus on building scalable, intelligent, and impactful digital solutions.",
    'I enjoy developing end-to-end applications that combine intelligent systems with clean, intuitive, and user-centered design. My work primarily focuses on building AI-powered products, particularly in the healthcare domain, where technology has the potential to solve real-world challenges and improve lives.',
    "I'm particularly interested in working with Large Language Models (LLMs), Retrieval-Augmented Generation (RAG), and modern full-stack technologies to build smart, efficient, and accessible solutions. My goal is not just to develop applications, but to create meaningful products that solve practical problems and are ready for real-world use.",
  ],
  facts: [
    { label: 'Focus', text: 'Healthcare technology solutions.' },
    { label: 'Mission', text: 'Building scalable products that create meaningful impact.' },
  ],
};

// Journey: experience first, then education. Set current: true on the role you are in now.
export const journey = {
  heading: 'My Journey',
  sub: 'An open book of experiences and education, each page a chapter in the story of growth and discovery.',
  experience: [
    { title: 'AI Engineer', when: 'Aug 2026 – Present', org: 'Nano Nino Inc', current: true,
      text: 'Currently working on the Courserev.ai product, building an AI Voice Concierge powered by LLMs, Telnyx, RAG, MCP, and AI agents for intelligent, real-time conversational voice workflows.' },
    { title: 'AI Engineer Intern', when: 'Apr 2026 – Jul 2026', org: 'ECLearnix Edtech Private Limited',
      text: 'Contributed to 4 AI-driven applications using Python, Machine Learning, Deep Learning and Generative AI: an MCP-based AI agent system, a Text-to-Design AI platform, an AI-powered UI/UX automation tool, and an intelligent workflow automation system. Implemented LLM integrations, prompt engineering pipelines, backend modules and AI-driven automation workflows.' },
    { title: 'Web Development Intern (Online)', when: 'Mar 2026 – May 2026', org: 'Zidio Development',
      text: 'Developing and maintaining modern web applications with a focus on performance, responsiveness, and clean user experience. Contributing to real-world projects using current web technologies.' },
    { title: 'Full Stack Python Developer Intern', when: 'Jun 2025', org: 'Code Infinite Technology, Coimbatore',
      text: 'Worked on end-to-end web application development using Python, Django, SQL, and modern frontend technologies. Gained hands-on experience in building scalable and user-focused applications.' },
    { title: 'Machine Learning Intern', when: 'Dec 2024 – Jan 2025', org: 'EMGLITZ Technologies, Coimbatore',
      text: 'Applied machine learning techniques on real-world datasets using Python and data visualization tools. Built models to identify patterns and improve prediction accuracy.' },
  ],
  education: [
    { title: 'B.E Computer Science and Technology', when: '2022 – 2026', org: 'SNS College of Engineering',
      text: 'Built a strong foundation in software engineering, data structures, and AI/ML. Focused on developing real-world projects in full-stack development and intelligent systems.' },
    { title: 'HSC', when: '2021 – 2022', org: 'Annai Violet Matric Hr. Sec. School',
      text: 'Completed higher secondary education with a focus on mathematics and computer science, developing analytical thinking and problem-solving skills.' },
    { title: 'SSLC', when: '2019 – 2020', org: 'Brilliant Matric Hr. Sec. School',
      text: 'Established core academic fundamentals with a strong interest in technology and logical reasoning, laying the groundwork for future studies in computer science.' },
  ],
};

// Skills, in groups (one card per group).
export const skills = {
  heading: 'Skills & Technologies',
  sub: 'Languages, frameworks, cloud platforms, and AI tooling powering my builds.',
  groups: [
    { name: 'Frontend', items: ['HTML5', 'CSS3', 'JavaScript', 'TypeScript', 'React.js', 'Redux.js', 'Next.js', 'Tailwind CSS', 'Bootstrap 5'] },
    { name: 'Backend', items: ['Python', 'Node.js', 'Express.js', 'Django', 'Flask', 'Socket.io', 'JWT', 'Nginx'] },
    { name: 'AI & Data', items: ['LLMs', 'Langchain', 'Ollama', 'NumPy', 'Pandas', 'Matplotlib', 'Scikit-learn', 'Power BI', 'Tableau'] },
    { name: 'Databases', items: ['MongoDB', 'PostgreSQL', 'MySQL', 'SQLite', 'Firebase', 'Supabase'] },
    { name: 'Cloud', items: ['AWS', 'Azure', 'GCP'] },
    { name: 'Tools & Design', items: ['Git & GitHub', 'Postman', 'Figma', 'Canva', 'FlutterFlow'] },
  ],
};

// Certificates: image is the thumbnail, full opens when clicked.
export const certificates = [
  {
    "title": "Micro-Certification - Agentic AI Executive",
    "issuer": "ServiceNow",
    "date": "Sep 2025",
    "category": "AI/ML",
    "image": "/certificates/thumbs/servicenow.webp",
    "full": "/certificates/servicenow.png"
  },
  {
    "title": "Databricks Accredited Generative AI Fundamentals",
    "issuer": "Databricks Academy",
    "date": "Oct 2025",
    "category": "AI/ML",
    "image": "/certificates/thumbs/databricks.webp",
    "full": "/certificates/databricks.png"
  },
  {
    "title": "Azure AI Fundamentals",
    "issuer": "Microsoft",
    "date": "Sep 2025",
    "category": "AI/ML",
    "image": "/certificates/thumbs/azureai.webp",
    "full": "/certificates/azureai.png"
  },
  {
    "title": "Deep Learning",
    "issuer": "Reccsar Private Limited",
    "date": "Nov 2024",
    "category": "AI/ML",
    "image": "/certificates/thumbs/DL.webp",
    "full": "/certificates/DL.jpg"
  },
  {
    "title": "AWS Databricks Platform Architect",
    "issuer": "Databricks Academy",
    "date": "Oct 2025",
    "category": "Cloud",
    "image": "/certificates/thumbs/databricksaws.webp",
    "full": "/certificates/databricksaws.png"
  },
  {
    "title": "Cloud Computing",
    "issuer": "NPTEL",
    "date": "Oct 2024",
    "category": "Cloud",
    "image": "/certificates/thumbs/CLOUD  COMMPUTING.webp",
    "full": "/certificates/CLOUD  COMMPUTING.jpg"
  },
  {
    "title": "Mastering Cloud Engineering with AWS and Python",
    "issuer": "Code Signal",
    "date": "Aug 2025",
    "category": "Cloud",
    "image": "/certificates/thumbs/codesignalMCEWAWS.webp",
    "full": "/certificates/codesignalMCEWAWS.png"
  },
  {
    "title": "UI/UX Design Traineeship",
    "issuer": "Maiyyam",
    "date": "Feb 2025",
    "category": "UI/UX",
    "image": "/certificates/thumbs/UX Design.webp",
    "full": "/certificates/UX Design.png"
  },
  {
    "title": "Responsive Web Design",
    "issuer": "FreeCodeCamp",
    "date": "Apr 2025",
    "category": "Web Development",
    "image": "/certificates/thumbs/RWD.webp",
    "full": "/certificates/RWD.png"
  },
  {
    "title": "React.js Unfiltered - AIALCHEMIST",
    "issuer": "Gyan Ganga Institute of Technology and Science",
    "date": "July 2025",
    "category": "Web Development",
    "image": "/certificates/thumbs/react.webp",
    "full": "/certificates/react.jpg"
  },
  {
    "title": "Full-Stack(MERN) App/Web Development Traineeship",
    "issuer": "Maiyyam",
    "date": "May 2025",
    "category": "Web Development",
    "image": "/certificates/thumbs/FSD MAiyyam.webp",
    "full": "/certificates/FSD MAiyyam.png"
  },
  {
    "title": "Postman API Fundamentals Student Expert",
    "issuer": "Postman",
    "date": "Jun 2025",
    "category": "Web Development",
    "image": "/certificates/thumbs/postman.webp",
    "full": "/certificates/postman.png"
  },
  {
    "title": "INTRODUCTION TO MONGODB",
    "issuer": "MongoDB University",
    "date": "Jun 2025",
    "category": "Web Development",
    "image": "/certificates/thumbs/intro to mongodb.webp",
    "full": "/certificates/intro to mongodb.png"
  },
  {
    "title": "Python Flask",
    "issuer": "Mind Luster",
    "date": "May 2025",
    "category": "Web Development",
    "image": "/certificates/thumbs/pythonflask.webp",
    "full": "/certificates/pythonflask.png"
  },
  {
    "title": "Prompt Engineering",
    "issuer": "Infosys SpringBoard",
    "date": "Aug 2025",
    "category": "AI/ML",
    "image": "/certificates/thumbs/promptinfosys.webp",
    "full": "/certificates/promptinfosys.png"
  },
  {
    "title": "Natural Language Processing",
    "issuer": "Reccsar Private Limited",
    "date": "Nov 2024",
    "category": "AI/ML",
    "image": "/certificates/thumbs/NLP.webp",
    "full": "/certificates/NLP.jpg"
  },
  {
    "title": "Progressive Hands-on App Developement",
    "issuer": "KPR Institute of Engineering and Technology",
    "date": "Jan 2025",
    "category": "Web Development",
    "image": "/certificates/thumbs/PWA.webp",
    "full": "/certificates/PWA.jpg"
  },
  {
    "title": "Python Essentials 1",
    "issuer": "CISCO Networking Academy",
    "date": "Jun 2025",
    "category": "Python",
    "image": "/certificates/thumbs/python essentials 1.webp",
    "full": "/certificates/python essentials 1.png"
  },
  {
    "title": "Mastering Algorithms and Data Structures in Python",
    "issuer": "Code Signal",
    "date": "Sep 2025",
    "category": "Python",
    "image": "/certificates/thumbs/mastering A&DS In python.webp",
    "full": "/certificates/mastering A&DS In python.png"
  },
  {
    "title": "Introduction to Machine Learning: Art of the Possible",
    "issuer": "AWS Training and Certification",
    "date": "July 2025",
    "category": "AI/ML",
    "image": "/certificates/thumbs/intro to ML art of the possible.webp",
    "full": "/certificates/intro to ML art of the possible.png"
  },
  {
    "title": "Fundamentals of Machine Learning and Artificial Intelligence",
    "issuer": "AWS Training and Certification",
    "date": "Aug 2025",
    "category": "AI/ML",
    "image": "/certificates/thumbs/fundamentals of MLandAI.webp",
    "full": "/certificates/fundamentals of MLandAI.png"
  },
  {
    "title": "Foundation: Introduction to Langsmith",
    "issuer": "Langchain Academy",
    "date": "Aug 2025",
    "category": "AI/ML",
    "image": "/certificates/thumbs/intro to langsmith.webp",
    "full": "/certificates/intro to langsmith.png"
  },
  {
    "title": "Machine Learning Terminology and Process",
    "issuer": "AWS Training and Certification",
    "date": "Oct 2025",
    "category": "AI/ML",
    "image": "/certificates/thumbs/ml terminology.webp",
    "full": "/certificates/ml terminology.png"
  },
  {
    "title": "Introduction to Amazon SageMaker",
    "issuer": "AWS Training and Certification",
    "date": "Oct 2025",
    "category": "Cloud",
    "image": "/certificates/thumbs/intro to aws sagemaker.webp",
    "full": "/certificates/intro to aws sagemaker.png"
  },
  {
    "title": "Planning a Machine Learning Project",
    "issuer": "AWS Training and Certification",
    "date": "Oct 2025",
    "category": "AI/ML",
    "image": "/certificates/thumbs/ML Project AWS.webp",
    "full": "/certificates/ML Project AWS.png"
  }
];

// Projects, on colourful cards that stack as you scroll.
// Optional: url (a link button) and image (a screenshot in /public/projects/, e.g. '/projects/medisync.jpg').
export const projects = [
  {
    "title": "MediSync360 — AI Powered Healthcare Ecosystem",
    "category": "Healthcare Platform",
    "text": "Built a scalable AI-powered healthcare ecosystem integrating 10+ healthcare modules including patient monitoring, wearable analytics, workforce management, and medical interoperability using React.js, Node.js, Flask, and MongoDB. Implemented multimodal AI workflows supporting text, image, and voice-based symptom analysis with AI-driven recommendation systems, reducing manual preliminary health analysis effort through centralized digital healthcare workflows. Developed real-time monitoring pipelines and predictive healthcare analytics using WebSockets, NLP workflows, and intelligent processing systems for continuous patient activity tracking and healthcare insights.",
    "tags": [
      "React.js",
      "Flask",
      "MongoDB",
      "TensorFlow",
      "Tailwind CSS",
      "WebSockets",
      "NLP",
      "Ollama"
    ],
    "url": "",
    "image": ""
  },
  {
    "title": "Automated Individual Daily Work Reporting System",
    "category": "AI Automation",
    "text": "Developed an automated employee activity tracking platform integrating GitHub Webhooks, Google Sheets, PostgreSQL,and WhatsApp automation workflows. Built centralized automation pipelines for real-time activity monitoring and scheduled reporting, reducing manual reporting effort by 3+ hours weekly.",
    "tags": [
      "React.js",
      "Node.js",
      "Express.js",
      "PostgreSQL",
      "GitHub Webhooks",
      "Google Apps Script",
      "WhatsApp Web.js"
    ],
    "url": "",
    "image": ""
  },
  {
    "title": "Text-to-Design AI Platform",
    "category": "AI Assistant",
    "text": "Developed an AI-powered platform that converts natural language prompts into responsive UI layouts and reusable frontend components using Generative AI workflows. Integrated intelligent prompt-processing and dynamic rendering pipelines, reducing prompt-to-prototype UI generation time by approximately 60% for rapid frontend development workflows.",
    "tags": [
      "React.js",
      "Tailwind CSS",
      "Node.js",
      "Express.js",
      "Gemini API",
      "Generative AI"
    ],
    "url": "",
    "image": ""
  },
  {
    "title": "AI Job Finder",
    "category": "AI Automation",
    "text": "An automated job finder that searches for AI/ML/Software Engineering roles across various job boards (Wellfound, Greenhouse, Lever) and sends a daily HTML email summary.",
    "tags": [
      "Next.js",
      "Python",
      "Fastapi",
      "GitHub Actions",
      "Email Automation"
    ],
    "url": "",
    "image": ""
  },
  {
    "title": "Wearable AI Health Monitoring System",
    "category": "Health Tech Platform",
    "text": "Developed a real-time wearable health monitoring platform tracking heart rate, SpO2, activity levels, and health trends through AI-powered analytics dashboards. Built continuous health monitoring pipelines with sub-second dashboard updates and intelligent health insight generation across multiple test sessions using Flask, MongoDB, REST APIs, and visualization systems.",
    "tags": [
      "React.js",
      "Flask",
      "MongoDB",
      "Recharts",
      "Python",
      "REST APIs"
    ],
    "url": "",
    "image": ""
  },
  {
    "title": "AI Expense Tracker",
    "category": "AI Assistant",
    "text": "A modern, production-ready finance dashboard built with React, Vite, Tailwind CSS, Supabase Auth, Express, and PostgreSQL. Premium dashboard UI with responsive layouts and motion effects Supabase authentication and PostgreSQL-ready backend architecture Expense, income, budget, analytics, AI advisor, reports, and notifications. Mobile-friendly, dark/light theme support, and performance-aware routing.",
    "tags": [
      "React.js",
      "Vite",
      "Tailwind CSS",
      "Supabase Auth",
      "Express",
      "PostgreSQL"
    ],
    "url": "",
    "image": ""
  },
  {
    "title": "Smart LMS System",
    "category": "Management System",
    "text": "A full-stack management system designed for handling operations like user management, orders, and analytics (adaptable for LMS or restaurant management).",
    "tags": [
      "React.js",
      "Flask",
      "MongoDB",
      "Express"
    ],
    "url": "",
    "image": ""
  }
];

// Testimonials (from the old site's approved reviews).
export const testimonials = [
  {
    "name": "Siva V",
    "role": "Full Stack Developer",
    "company": "SurgeonsLab",
    "linkedin": "https://www.linkedin.com/in/siva-v-30b86a210/",
    "rating": 5,
    "text": [
      "I’ve had the opportunity to work with Prem and have been consistently impressed by his strong technical knowledge and problem-solving skills. He has a solid understanding of Full Stack and AI technologies, learns quickly, and approaches complex challenges with a practical mindset. I highly recommend Prem for roles where strong technical expertise, adaptability, and a passion for building innovative solutions are valued."
    ]
  },
  {
    "name": "ET Gaming - தமிழ்",
    "role": "Client",
    "company": "ETBros",
    "linkedin": "",
    "rating": 5,
    "text": [
      "I had a great experience working with Prem on our website project for ET Gaming. From the beginning, he took the time to understand all of our requirements and made sure every detail was implemented as requested. He communicated clearly throughout the development process, was open to feedback, and quickly made any changes we needed.",
      "The quality of the website exceeded our expectations. It is modern, responsive, easy to use, and performs smoothly across different devices. Prem paid attention to both the design and functionality, ensuring the final product looked professional and worked exactly as we wanted.",
      "What impressed us the most was his dedication and commitment to delivering a project that truly satisfied our requirements. He was reliable, delivered on time, and maintained a professional attitude throughout the project.",
      "Overall, we are very satisfied with the service provided by Prem and would highly recommend him to anyone looking for a skilled and trustworthy web developer. We look forward to working with him again on future projects"
    ]
  },
  {
    "name": "Vanisree M",
    "role": "UI/UX Developer",
    "company": "7dots.space",
    "linkedin": "https://www.linkedin.com/in/vanisree-m/",
    "rating": 5,
    "text": [
      "I highly recommend Prem. He is a talented and versatile professional with a strong eagerness to learn and execute. He brings solid knowledge and proven skills to everything he does in his field."
    ]
  },
  {
    "name": "Dr.Pravin thangavelu",
    "role": "Executive Director",
    "company": "ECLearnix Edtech Private Limited",
    "linkedin": "https://www.linkedin.com/in/dr-pravin-thangavelu-32942569/",
    "rating": 5,
    "text": [
      "It has been a pleasure mentoring Prem during his internship as an AI Engineer. Throughout this period, I was consistently impressed by his dedication, curiosity, and eagerness to learn. He quickly grasped new concepts, took ownership of his responsibilities, and approached every task with a positive attitude.",
      "Prem has shown strong potential in AI, machine learning, and software development. He contributed well to project work, demonstrated good problem-solving skills, and was always willing to explore new technologies. I’m confident that with his passion and commitment to continuous learning, he will be a valuable addition to any team and has a bright future ahead."
    ]
  },
  {
    "name": "Gopinath Manickam",
    "role": "Mobile App Developer",
    "company": "ECLearnix Edtech Private Limited",
    "linkedin": "https://www.linkedin.com/in/gopinath-manickam-941415234/",
    "rating": 5,
    "text": [
      "I am delighted to recommend Prem for opportunities in AI Product Engineer.",
      "During his internship, Prem consistently demonstrated exceptional learning agility, adaptability, and a strong passion for emerging AI technologies. He quickly grasped new concepts, proactively took ownership of tasks, and showed a remarkable ability to apply his knowledge to real-world challenges.",
      "His dedication, curiosity, and continuous improvement mindset make him a promising AI Product Engineer. I am confident that Prem will be a valuable asset to any team and wish him great success in his professional journey."
    ]
  }
];

export const contact = {
  heading: 'Get in Touch',
  sub: 'Open to AI product engineering and full-stack roles, freelance builds and collaborations. Reach out, I reply quickly.',
};
