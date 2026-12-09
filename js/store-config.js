/**
 * KANHA MEDICAL STORE — Central Configuration
 * ============================================
 * Akash bhai: Apni real store details yahan update karein.
 * Is ek file ko edit karne se poori website automatically update ho jayegi.
 */

window.STORE_CONFIG = {
  // 1. Store Identity & Contact
  storeName: "Kanha Medical Store",
  tagline: "100% Genuine Medicines & Free Home Delivery (10 KM)",
  whatsappNumber: "918687764310", // Format: 91 + 10-digit mobile number (bina '+' ya space ke)
  phoneDisplay: "+91 86877 64310",
  email: "care@kanhamedical.example",

  // 2. License, Pharmacist & Address
  drugLicenseNo: "DL-DEMO-20B/21B-00412",
  pharmacistName: "Registered Pharmacist",
  address: "Sports College Road, Near Dhruv Value Automobiles, Gorakhpur, Uttar Pradesh",
  landmark: "Near Dhruv Value Automobiles, Sports College Road, Gorakhpur",

  // 3. Timings & Delivery Settings
  timings: {
    days: "Monday – Sunday (All 7 Days Open)",
    hoursDisplay: "8:00 AM – 10:30 PM",
    openHour24: 8,
    closeHour24: 22.5,
    emergencyNote: "Urgent night orders ke liye WhatsApp ya call karein"
  },
  delivery: {
    estimatedTime: "30–45 mins free delivery",
    radiusKm: 10,
    freeAbove: 0,
    fee: 0
  },

  // 4. Google Maps
  maps: {
    directionsUrl: "https://maps.google.com/?q=Kanha+Medical+Store+Sports+College+Road+Near+Dhruv+Value+Automobiles+Gorakhpur",
    embedQuery: "Sports College Road, Near Dhruv Value Automobiles, Gorakhpur, Uttar Pradesh"
  },

  // 5. Promo Banner (matches Winter Wellness Collection hero card)
  promoBanner: {
    title: "Winter Wellness Collection",
    subtitle: "Up to 16% OFF • Free Delivery 10 KM",
    ctaText: "Shop Now",
    targetCategory: "Winter Essentials",
    image: "images/banner-winter.jpg"
  },

  categoryImages: {
    "Medicines": "images/prod-medicines.jpg",
    "Baby Care": "images/prod-baby.jpg",
    "Personal Care": "images/prod-personal.jpg",
    "Winter Essentials": "images/prod-winter.jpg",
    "Wellness": "images/prod-wellness.jpg",
    "Ayurveda": "images/prod-ayurveda.jpg",
    "Senior Care": "images/prod-senior.jpg",
    "Nutrition": "images/prod-nutrition.jpg",
    "Devices": "images/prod-devices.jpg"
  },

  // 6. Store Offers
  offers: [
    {
      id: "off-delivery",
      badge: "10 KM FREE DELIVERY",
      title: "Free Home Delivery up to 10 KM in Gorakhpur",
      desc: "Sports College Road & nearby areas me tez aur safe home delivery.",
      filterCategory: "All"
    },
    {
      id: "off-winter",
      badge: "WINTER SPECIAL",
      title: "Up to 15% OFF on Winter & Immunity Care",
      desc: "Chyawanprash, Cough Syrups, Moisturizers aur Pain Relief gels par special discount.",
      filterCategory: "Winter Essentials"
    },
    {
      id: "off-chronic",
      badge: "28-DAY REFILL",
      title: "Monthly BP & Sugar Refill + Free Reminder",
      desc: "Har mahine regular medicines par savings + 28ve din automatic refill follow-up.",
      filterCategory: "Senior Care"
    }
  ],

  // 7. 9 Core Categories (exact 3x3 Shop by Category grid)
  categories: [
    { id: "Medicines", label: "Medicines", bg: "#CCFBF1", color: "#0F766E" },
    { id: "Baby Care", label: "Baby Care", bg: "#DBEAFE", color: "#2563EB" },
    { id: "Personal Care", label: "Personal Care", bg: "#FCE7F3", color: "#DB2777" },
    { id: "Winter Essentials", label: "Winter Essentials", bg: "#FFEDD5", color: "#EA580C" },
    { id: "Wellness", label: "Wellness", bg: "#DCFCE7", color: "#16A34A" },
    { id: "Ayurveda", label: "Ayurveda", bg: "#FEE2E2", color: "#DC2626" },
    { id: "Senior Care", label: "Senior Care", bg: "#EDE9FE", color: "#7C3AED" },
    { id: "Nutrition", label: "Nutrition", bg: "#FEF9C3", color: "#CA8A04" },
    { id: "Devices", label: "Devices", bg: "#F1F5F9", color: "#475569" }
  ],

  // 8. Medicine & Healthcare Catalog
  medicines: [
    // Medicines
    {
      id: "med-dolo-650",
      name: "Dolo 650 Tablet",
      composition: "Paracetamol IP 650 mg",
      brand: "Micro Labs",
      category: "Medicines",
      pack: "Strip of 15 Tablets",
      mrp: 36,
      price: 30,
      rx: false,
      inStock: true
    },
    {
      id: "med-pan-d",
      name: "Pan-D Capsule PR",
      composition: "Pantoprazole 40 mg + Domperidone 30 mg",
      brand: "Alkem Labs",
      category: "Medicines",
      pack: "Strip of 15 Capsules",
      mrp: 215,
      price: 185,
      rx: false,
      inStock: true
    },
    {
      id: "med-azithral-500",
      name: "Azithral 500 Tablet",
      composition: "Azithromycin IP 500 mg",
      brand: "Alembic Pharma",
      category: "Medicines",
      pack: "Strip of 5 Tablets",
      mrp: 132,
      price: 118,
      rx: true,
      inStock: true
    },
    {
      id: "med-augmentin-625",
      name: "Augmentin 625 Duo",
      composition: "Amoxycillin 500 mg + Clavulanic Acid 125 mg",
      brand: "GSK Pharma",
      category: "Medicines",
      pack: "Strip of 10 Tablets",
      mrp: 223,
      price: 198,
      rx: true,
      inStock: true
    },

    // Winter Essentials
    {
      id: "win-chyawanprash",
      name: "Dabur Chyawanprash",
      composition: "Awaleha • 40+ Ayurvedic Immunity Herbs",
      brand: "Dabur",
      category: "Winter Essentials",
      pack: "Jar of 950 g",
      mrp: 425,
      price: 365,
      rx: false,
      inStock: true
    },
    {
      id: "win-benadryl",
      name: "Benadryl Cough Formula",
      composition: "Diphenhydramine + Ammonium Chloride",
      brand: "Kenvue / J&J",
      category: "Winter Essentials",
      pack: "Bottle of 150 ml",
      mrp: 158,
      price: 142,
      rx: false,
      inStock: true
    },
    {
      id: "win-vicks-vaporub",
      name: "Vicks VapoRub Balm",
      composition: "Menthol + Camphor + Eucalyptus Oil",
      brand: "P&G Health",
      category: "Winter Essentials",
      pack: "Bottle of 50 ml",
      mrp: 175,
      price: 158,
      rx: false,
      inStock: true
    },
    {
      id: "win-montair-lc",
      name: "Montair LC Tablet",
      composition: "Montelukast 10 mg + Levocetirizine 5 mg",
      brand: "Cipla",
      category: "Winter Essentials",
      pack: "Strip of 15 Tablets",
      mrp: 350,
      price: 305,
      rx: true,
      inStock: true
    },

    // Baby Care
    {
      id: "baby-pampers-m",
      name: "Pampers Active Baby Pants",
      composition: "Ultra-Absorb Diaper Pants (Medium)",
      brand: "Pampers",
      category: "Baby Care",
      pack: "Pack of 38 Pants",
      mrp: 599,
      price: 519,
      rx: false,
      inStock: true
    },
    {
      id: "baby-lotion",
      name: "Johnson's Baby Lotion",
      composition: "Mild Hypoallergenic Daily Moisturizer",
      brand: "Johnson & Johnson",
      category: "Baby Care",
      pack: "Bottle of 200 ml",
      mrp: 225,
      price: 199,
      rx: false,
      inStock: true
    },

    // Personal Care
    {
      id: "pers-dettol-550",
      name: "Dettol Antiseptic Liquid",
      composition: "Chloroxylenol IP 4.8% w/v",
      brand: "Reckitt",
      category: "Personal Care",
      pack: "Bottle of 550 ml",
      mrp: 249,
      price: 225,
      rx: false,
      inStock: true
    },
    {
      id: "pers-cetaphil",
      name: "Cetaphil Gentle Cleanser",
      composition: "Niacinamide + Panthenol Soap-Free Wash",
      brand: "Galderma",
      category: "Personal Care",
      pack: "Bottle of 125 ml",
      mrp: 399,
      price: 355,
      rx: false,
      inStock: true
    },

    // Wellness
    {
      id: "well-volini-gel",
      name: "Volini Pain Relief Gel",
      composition: "Diclofenac Diethylamine + Methyl Salicylate",
      brand: "Sun Pharma",
      category: "Wellness",
      pack: "Tube of 75 g",
      mrp: 245,
      price: 215,
      rx: false,
      inStock: true
    },
    {
      id: "well-electral-ors",
      name: "Electral ORS Powder",
      composition: "WHO Oral Rehydration Salts",
      brand: "FDC Limited",
      category: "Wellness",
      pack: "Pack of 21.8 g",
      mrp: 24,
      price: 22,
      rx: false,
      inStock: true
    },

    // Ayurveda
    {
      id: "ayur-liv52",
      name: "Himalaya Liv.52 DS",
      composition: "Herbal Liver Care Formula",
      brand: "Himalaya Wellness",
      category: "Ayurveda",
      pack: "Bottle of 60 Tablets",
      mrp: 210,
      price: 185,
      rx: false,
      inStock: true
    },
    {
      id: "ayur-honitus",
      name: "Dabur Honitus Syrup",
      composition: "Honey + Tulsi + Mulethi Herbal Cough Relief",
      brand: "Dabur",
      category: "Ayurveda",
      pack: "Bottle of 100 ml",
      mrp: 120,
      price: 108,
      rx: false,
      inStock: true
    },

    // Senior Care
    {
      id: "sen-shelcal-500",
      name: "Shelcal 500 Tablet",
      composition: "Calcium 500 mg + Vitamin D3 250 IU",
      brand: "Torrent Pharma",
      category: "Senior Care",
      pack: "Strip of 15 Tablets",
      mrp: 158,
      price: 138,
      rx: false,
      inStock: true
    },
    {
      id: "sen-telma-40",
      name: "Telma 40 Tablet",
      composition: "Telmisartan IP 40 mg (BP Care)",
      brand: "Glenmark",
      category: "Senior Care",
      pack: "Strip of 15 Tablets",
      mrp: 214,
      price: 189,
      rx: true,
      inStock: true
    },
    {
      id: "sen-glycomet-500",
      name: "Glycomet 500 SR",
      composition: "Metformin Hydrochloride SR 500 mg",
      brand: "USV Pvt Ltd",
      category: "Senior Care",
      pack: "Strip of 20 Tablets",
      mrp: 52,
      price: 46,
      rx: true,
      inStock: true
    },

    // Nutrition
    {
      id: "nut-becosules-z",
      name: "Becosules Z Capsule",
      composition: "Vitamin B-Complex + Vitamin C + Zinc",
      brand: "Pfizer",
      category: "Nutrition",
      pack: "Strip of 20 Capsules",
      mrp: 55,
      price: 49,
      rx: false,
      inStock: true
    },
    {
      id: "nut-ensure",
      name: "Ensure Vanilla Nutrition",
      composition: "Complete Balanced Protein & 32 Nutrients",
      brand: "Abbott",
      category: "Nutrition",
      pack: "Jar of 400 g",
      mrp: 765,
      price: 685,
      rx: false,
      inStock: true
    },

    // Devices
    {
      id: "dev-accu-chek",
      name: "Accu-Chek Active Strips",
      composition: "Blood Glucose Test Strips",
      brand: "Roche Diabetes",
      category: "Devices",
      pack: "Box of 50 Strips",
      mrp: 1099,
      price: 945,
      rx: false,
      inStock: true
    },
    {
      id: "dev-thermometer",
      name: "Dr. Morepen Thermometer",
      composition: "Digital Clinical Fever Thermometer",
      brand: "Morepen Labs",
      category: "Devices",
      pack: "1 Unit (With Case)",
      mrp: 195,
      price: 159,
      rx: false,
      inStock: true
    }
  ]
};
