/**
 * KANHA MEDICAL STORE — Central Configuration (Fallback & Static Mode)
 * Server runtime (/api/store-info) overrides medicines & store metadata live from SQLite.
 */

window.STORE_CONFIG = {
  storeName: "Kanha Medical Store",
  tagline: "100% Genuine Medicines & Free Home Delivery (10 KM)",
  whatsappNumber: "918687764310",
  phoneDisplay: "+91 86877 64310",
  email: "care@kanhamedical.in",

  drugLicenseNo: "UP Drug License Verified (Form 20 / 21)",
  pharmacistName: "Akash Kumar (Owner & Pharmacist)",
  address: "Sports College Road, Jungle Nakaha No. 2, Bhagwanpur (Near Dhruv Value Automobiles), Gorakhpur - 273004, UP",
  landmark: "Near Dhruv Value Automobiles, Sports College Road, Bhagwanpur, Gorakhpur",

  timings: {
    days: "Open All 7 Days • 24×7 Emergency Support",
    hoursDisplay: "8:00 AM – 10:30 PM (24 Hr On Call)",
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

  maps: {
    directionsUrl: "https://maps.google.com/?q=Kanha+Medical+Store+Sports+College+Road+Near+Dhruv+Value+Automobiles+Gorakhpur",
    embedQuery: "Sports College Road, Near Dhruv Value Automobiles, Gorakhpur, Uttar Pradesh"
  },

  promoBanner: {
    badge: "GRAND WELCOME • CODE: WELCOME18",
    title: "Flat 18% OFF + Free Delivery",
    subtitle: "First order 18% OFF • Regular Meds Flat 15% OFF • 10 KM Gorakhpur",
    ctaText: "Claim 18% OFF",
    targetCategory: "All",
    coupon: "WELCOME18",
    image: "images/hero-slide-welcome18.png"
  },

  promoSlides: [
    {
      id: "slide-1",
      badge: "GRAND WELCOME • CODE: WELCOME18",
      title: "Flat 18% OFF + Free Delivery",
      subtitle: "First order 18% OFF • Regular Meds Flat 15% OFF • 10 KM Gorakhpur",
      ctaText: "Claim 18% OFF",
      targetCategory: "All",
      coupon: "WELCOME18",
      image: "images/hero-slide-welcome18.png"
    },
    {
      id: "slide-2",
      badge: "WINTER & BABY SPECIAL",
      title: "Winter Immunity & Baby Care",
      subtitle: "Chyawanprash, Vicks, Zandu Balm & MamyPoko Pants",
      ctaText: "Shop Winter",
      targetCategory: "Winter Essentials",
      image: "images/hero-slide-winter.png"
    },
    {
      id: "slide-3",
      badge: "BP & SUGAR • FLAT 15% OFF",
      title: "Daily Meds & 28-Day Refill",
      subtitle: "Telma, Glycomet, Omron BP & Accu-Chek Sugar Machine",
      ctaText: "Shop Now",
      targetCategory: "Senior Care",
      image: "images/hero-slide-bpsugar.png"
    },
    {
      id: "slide-4",
      badge: "HOSPITAL GRADE • FLAT 30% OFF",
      title: "Surgical Items Flat 30% OFF",
      subtitle: "3M Micropore, Romsons IV Cannula, Masks & Dressing Kits",
      ctaText: "Shop 30% OFF",
      targetCategory: "Surgical",
      image: "images/hero-slide-surgical.png"
    }
  ],

  categoryImages: {
    "Medicines": "images/cat-medicines.jpg",
    "Baby Care": "images/cat-baby.jpg",
    "Personal Care": "images/cat-personal.jpg",
    "Winter Essentials": "images/cat-winter.jpg",
    "Wellness": "images/cat-wellness.jpg",
    "Ayurveda": "images/cat-ayurveda.jpg",
    "Senior Care": "images/cat-senior.jpg",
    "Nutrition": "images/cat-nutrition.jpg",
    "Devices": "images/cat-devices.jpg",
    "Surgical": "images/cat-surgical.jpg"
  },

  offers: [
    {
      id: "off-welcome",
      badge: "FLAT 18% OFF • CODE: WELCOME18",
      title: "Flat 18% OFF on First Order + Free Delivery",
      desc: "Sports College Road & 10 KM Gorakhpur me 30–45 min fast delivery.",
      filterCategory: "All"
    },
    {
      id: "off-winter-baby",
      badge: "WINTER & BABY SPECIAL • UP TO 20% OFF",
      title: "Johnson's Baby, Pampers, MamyPoko & Chyawanprash",
      desc: "Sardiyon me bachon aur parivaar ke winter essentials par bumper savings.",
      filterCategory: "Baby Care"
    },
    {
      id: "off-devices",
      badge: "UP TO 20% OFF • HOME HEALTH",
      title: "BP Machine, Sugar Glucometer & Monthly Refills",
      desc: "Omron BP Monitor, Accu-Chek, aur 28-Day regular BP/Sugar refill reminder.",
      filterCategory: "Devices"
    }
  ],

  categories: [
    { id: "Medicines", label: "Medicines", bg: "#CCFBF1", color: "#0F766E", image: "images/cat-medicines.jpg" },
    { id: "Baby Care", label: "Baby Care", bg: "#DBEAFE", color: "#2563EB", image: "images/cat-baby.jpg" },
    { id: "Personal Care", label: "Personal Care", bg: "#FCE7F3", color: "#DB2777", image: "images/cat-personal.jpg" },
    { id: "Winter Essentials", label: "Winter Care", bg: "#FFEDD5", color: "#EA580C", image: "images/cat-winter.jpg" },
    { id: "Wellness", label: "Wellness", bg: "#DCFCE7", color: "#16A34A", image: "images/cat-wellness.jpg" },
    { id: "Ayurveda", label: "Himalaya & Herb", bg: "#FEE2E2", color: "#DC2626", image: "images/cat-ayurveda.jpg" },
    { id: "Senior Care", label: "BP & Sugar", bg: "#EDE9FE", color: "#7C3AED", image: "images/cat-senior.jpg" },
    { id: "Nutrition", label: "Nutrition", bg: "#FEF9C3", color: "#CA8A04", image: "images/cat-nutrition.jpg" },
    { id: "Devices", label: "BP & Devices", bg: "#E2E8F0", color: "#334155", image: "images/cat-devices.jpg" },
    { id: "Surgical", label: "Surgical 30%", bg: "#FEE2E2", color: "#DC2626", image: "images/cat-surgical.jpg" }
  ],

  bestSellerIds: [
    "ayur-ashwagandha",
    "pers-dettol-550",
    "win-zandu-balm",
    "baby-pampers-m",
    "baby-mamypoko-l",
    "baby-lotion",
    "dev-bp-monitor",
    "dev-glucometer",
    "win-chyawanprash",
    "ayur-liv52",
    "well-volini-gel",
    "med-pantosec-d"
  ],

  medicines: [
    { id: "med-dolo-650", name: "Dolo 650 Tablet", composition: "Paracetamol IP 650 mg (Fever & Pain)", brand: "Micro Labs", category: "Medicines", pack: "Strip of 15 Tablets", mrp: 40, price: 34, rx: false, inStock: true, image: "images/products/med-dolo-650.jpg" },
    { id: "med-pan-d", name: "Pan-D Capsule PR", composition: "Pantoprazole 40 mg + Domperidone 30 mg", brand: "Alkem Labs", category: "Medicines", pack: "Strip of 15 Capsules", mrp: 220, price: 187, rx: false, inStock: true, image: "images/products/med-pan-d.jpg" },
    { id: "med-pantosec-d", name: "Pantosec-D SR Capsule", composition: "Pantoprazole 40 mg + Domperidone 30 mg (Acidity)", brand: "Cipla", category: "Medicines", pack: "Strip of 10 Capsules", mrp: 148, price: 126, rx: false, inStock: true, image: "images/products/med-pantosec-d.jpg" },
    { id: "med-azithral-500", name: "Azithral 500 Tablet", composition: "Azithromycin IP 500 mg", brand: "Alembic Pharma", category: "Medicines", pack: "Strip of 5 Tablets", mrp: 132, price: 112, rx: true, inStock: true, image: "images/products/med-azithral-500.jpg" },
    { id: "med-augmentin-625", name: "Augmentin 625 Duo", composition: "Amoxycillin 500 mg + Clavulanic Acid 125 mg", brand: "GSK Pharma", category: "Medicines", pack: "Strip of 10 Tablets", mrp: 223, price: 190, rx: true, inStock: true, image: "images/products/med-augmentin-625.jpg" },
    { id: "med-combiflam", name: "Combiflam Tablet", composition: "Ibuprofen 400 mg + Paracetamol 325 mg", brand: "Sanofi", category: "Medicines", pack: "Strip of 20 Tablets", mrp: 48, price: 41, rx: false, inStock: true, image: "images/products/med-combiflam.jpg" },

    { id: "baby-pampers-m", name: "Pampers Active Baby Pants (M)", composition: "Ultra-Absorb Baby Diaper Pants", brand: "Pampers", category: "Baby Care", pack: "Pack of 38 Pants", mrp: 599, price: 499, rx: false, inStock: true, image: "images/products/baby-pampers-m.jpg" },
    { id: "baby-mamypoko-l", name: "MamyPoko Pants Extra Absorb (L)", composition: "All-Night Leak Lock Baby Pants", brand: "MamyPoko", category: "Baby Care", pack: "Pack of 34 Pants", mrp: 549, price: 459, rx: false, inStock: true, image: "images/products/baby-mamypoko-l.jpg" },
    { id: "baby-lotion", name: "Johnson's Baby Lotion", composition: "Mild Hypoallergenic Daily Moisturizer", brand: "Johnson & Johnson", category: "Baby Care", pack: "Bottle of 200 ml", mrp: 225, price: 189, rx: false, inStock: true, image: "images/products/baby-lotion.jpg" },
    { id: "baby-powder", name: "Johnson's Baby Powder", composition: "Soft Clinically Mild Baby Powder", brand: "Johnson & Johnson", category: "Baby Care", pack: "Bottle of 200 g", mrp: 185, price: 159, rx: false, inStock: true, image: "images/products/baby-powder.jpg" },
    { id: "baby-himalaya-cream", name: "Himalaya Baby Cream", composition: "Olive Oil & Country Mallow Gentle Skin Care", brand: "Himalaya Wellness", category: "Baby Care", pack: "Tube of 100 ml", mrp: 170, price: 142, rx: false, inStock: true, image: "images/products/baby-himalaya-cream.jpg" },

    { id: "pers-dettol-550", name: "Dettol Antiseptic Liquid", composition: "Chloroxylenol IP 4.8% w/v First Aid", brand: "Reckitt", category: "Personal Care", pack: "Bottle of 550 ml", mrp: 249, price: 212, rx: false, inStock: true, image: "images/products/pers-dettol-550.jpg" },
    { id: "pers-cetaphil", name: "Cetaphil Gentle Cleanser", composition: "Niacinamide + Panthenol Soap-Free Wash", brand: "Galderma", category: "Personal Care", pack: "Bottle of 125 ml", mrp: 399, price: 345, rx: false, inStock: true, image: "images/products/pers-cetaphil.jpg" },
    { id: "pers-himalaya-neem", name: "Himalaya Neem Face Wash", composition: "Purifying Neem & Turmeric Pimple Care", brand: "Himalaya Wellness", category: "Personal Care", pack: "Tube of 150 ml", mrp: 210, price: 175, rx: false, inStock: true, image: "images/products/pers-himalaya-neem.jpg" },
    { id: "pers-boroline", name: "Boroline Antiseptic Cream", composition: "Boric Acid + Zinc Oxide Winter Skin Repair", brand: "GD Pharma", category: "Personal Care", pack: "Tube of 40 g", mrp: 90, price: 79, rx: false, inStock: true, image: "images/products/pers-boroline.jpg" },

    { id: "win-chyawanprash", name: "Dabur Chyawanprash", composition: "Awaleha • 40+ Ayurvedic Immunity Herbs", brand: "Dabur", category: "Winter Essentials", pack: "Jar of 950 g", mrp: 420, price: 357, rx: false, inStock: true, image: "images/products/win-chyawanprash.jpg" },
    { id: "win-dabur-honey", name: "Dabur Pure Honey", composition: "100% Pure Sunderban Honey • Winter Immunity", brand: "Dabur", category: "Winter Essentials", pack: "Bottle of 500 g", mrp: 280, price: 238, rx: false, inStock: true, image: "images/products/win-dabur-honey.jpg" },
    { id: "win-vicks-vaporub", name: "Vicks VapoRub Balm", composition: "Menthol + Camphor + Eucalyptus Cold Relief", brand: "P&G Health", category: "Winter Essentials", pack: "Bottle of 50 ml", mrp: 175, price: 149, rx: false, inStock: true, image: "images/products/win-vicks-vaporub.jpg" },
    { id: "win-zandu-balm", name: "Zandu Balm Ultra Power", composition: "Strong Headache, Cold & Body Ache Balm", brand: "Emami", category: "Winter Essentials", pack: "Bottle of 25 ml", mrp: 115, price: 98, rx: false, inStock: true, image: "images/products/win-zandu-balm.jpg" },
    { id: "win-benadryl", name: "Benadryl Cough Formula", composition: "Diphenhydramine + Ammonium Chloride", brand: "Kenvue / J&J", category: "Winter Essentials", pack: "Bottle of 150 ml", mrp: 160, price: 136, rx: false, inStock: true, image: "images/products/win-benadryl.jpg" },
    { id: "win-montair-lc", name: "Montair LC Tablet", composition: "Montelukast 10 mg + Levocetirizine 5 mg", brand: "Cipla", category: "Winter Essentials", pack: "Strip of 15 Tablets", mrp: 350, price: 298, rx: true, inStock: true, image: "images/products/win-montair-lc.jpg" },
    { id: "win-vaseline-400", name: "Vaseline Intensive Winter Lotion", composition: "Deep Restore Micro-Droplets Moisturizer", brand: "HUL", category: "Winter Essentials", pack: "Bottle of 400 ml", mrp: 399, price: 325, rx: false, inStock: true, image: "images/products/win-vaseline-400.jpg" },

    { id: "well-volini-gel", name: "Volini Pain Relief Gel", composition: "Diclofenac Diethylamine + Methyl Salicylate", brand: "Sun Pharma", category: "Wellness", pack: "Tube of 75 g", mrp: 245, price: 208, rx: false, inStock: true, image: "images/products/well-volini-gel.jpg" },
    { id: "well-moov-spray", name: "Moov Pain Relief Spray", composition: "Fast Action Back, Knee & Muscle Spray", brand: "Reckitt", category: "Wellness", pack: "Can of 80 g", mrp: 295, price: 249, rx: false, inStock: true, image: "images/products/well-moov-spray.jpg" },
    { id: "well-electral-ors", name: "Electral ORS Powder", composition: "WHO Oral Rehydration Salts", brand: "FDC Limited", category: "Wellness", pack: "Pack of 21.8 g", mrp: 25, price: 22, rx: false, inStock: true, image: "images/products/well-electral-ors.jpg" },
    { id: "well-digene-gel", name: "Digene Acidity Gel Mint", composition: "Fast Gas & Acidity Relief Syrup", brand: "Abbott", category: "Wellness", pack: "Bottle of 200 ml", mrp: 175, price: 149, rx: false, inStock: true, image: "images/products/well-digene-gel.jpg" },
    { id: "well-pudinhara", name: "Dabur Pudin Hara Pearls", composition: "Natural Mint Stomach & Gas Relief", brand: "Dabur", category: "Wellness", pack: "Pack of 10 Pearls", mrp: 32, price: 28, rx: false, inStock: true, image: "images/products/well-pudinhara.jpg" },

    { id: "ayur-ashwagandha", name: "Himalaya Ashwagandha", composition: "Pure Ashwagandha Root Immunity & Stress Care", brand: "Himalaya Wellness", category: "Ayurveda", pack: "Bottle of 60 Tablets", mrp: 240, price: 204, rx: false, inStock: true, image: "images/products/ayur-ashwagandha.jpg" },
    { id: "ayur-liv52", name: "Himalaya Liv.52 DS", composition: "Double Strength Herbal Liver Care Formula", brand: "Himalaya Wellness", category: "Ayurveda", pack: "Bottle of 60 Tablets", mrp: 210, price: 178, rx: false, inStock: true, image: "images/products/ayur-liv52.jpg" },
    { id: "ayur-honitus", name: "Dabur Honitus Cough Syrup", composition: "Honey + Tulsi + Mulethi Herbal Cough Relief", brand: "Dabur", category: "Ayurveda", pack: "Bottle of 100 ml", mrp: 120, price: 102, rx: false, inStock: true, image: "images/products/ayur-honitus.jpg" },
    { id: "ayur-giloy", name: "Baidyanath Giloy Juice", composition: "Natural Immunity & Fever Recovery Juice", brand: "Baidyanath", category: "Ayurveda", pack: "Bottle of 500 ml", mrp: 220, price: 187, rx: false, inStock: true, image: "images/products/ayur-giloy.jpg" },
    { id: "vet-calcium-1l", name: "Pashu Calcium & Mineral Tonic (Vet)", composition: "Veterinary Milk & Bone Strength Supplement", brand: "VetCare India", category: "Ayurveda", pack: "Bottle of 1 Litre", mrp: 280, price: 238, rx: false, inStock: true, image: "images/products/vet-calcium-1l.jpg" },

    { id: "sen-shelcal-500", name: "Shelcal 500 Tablet", composition: "Calcium 500 mg + Vitamin D3 250 IU", brand: "Torrent Pharma", category: "Senior Care", pack: "Strip of 15 Tablets", mrp: 158, price: 134, rx: false, inStock: true, image: "images/products/sen-shelcal-500.jpg" },
    { id: "sen-telma-40", name: "Telma 40 Tablet", composition: "Telmisartan IP 40 mg (BP Care)", brand: "Glenmark", category: "Senior Care", pack: "Strip of 15 Tablets", mrp: 214, price: 182, rx: true, inStock: true, image: "images/products/sen-telma-40.jpg" },
    { id: "sen-telma-h", name: "Telma H Tablet", composition: "Telmisartan 40 mg + Hydrochlorothiazide 12.5 mg", brand: "Glenmark", category: "Senior Care", pack: "Strip of 15 Tablets", mrp: 290, price: 246, rx: true, inStock: true, image: "images/products/sen-telma-h.jpg" },
    { id: "sen-glycomet-500", name: "Glycomet 500 SR", composition: "Metformin Hydrochloride SR 500 mg", brand: "USV Pvt Ltd", category: "Senior Care", pack: "Strip of 20 Tablets", mrp: 54, price: 46, rx: true, inStock: true, image: "images/products/sen-glycomet-500.jpg" },
    { id: "sen-glycomet-gp1", name: "Glycomet-GP 1 Tablet", composition: "Glimepiride 1 mg + Metformin 500 mg SR", brand: "USV Pvt Ltd", category: "Senior Care", pack: "Strip of 15 Tablets", mrp: 117, price: 99, rx: true, inStock: true, image: "images/products/sen-glycomet-gp1.jpg" },

    { id: "nut-becosules-z", name: "Becosules Z Capsule", composition: "Vitamin B-Complex + Vitamin C + Zinc", brand: "Pfizer", category: "Nutrition", pack: "Strip of 20 Capsules", mrp: 56, price: 48, rx: false, inStock: true, image: "images/products/nut-becosules-z.jpg" },
    { id: "nut-zincovit", name: "Zincovit Tablet", composition: "Multivitamin + Multimineral + Grape Seed", brand: "Apex Labs", category: "Nutrition", pack: "Strip of 15 Tablets", mrp: 110, price: 94, rx: false, inStock: true, image: "images/products/nut-zincovit.jpg" },
    { id: "nut-ensure", name: "Ensure Vanilla Nutrition", composition: "Complete Balanced Protein & 32 Nutrients", brand: "Abbott", category: "Nutrition", pack: "Jar of 400 g", mrp: 765, price: 659, rx: false, inStock: true, image: "images/products/nut-ensure.jpg" },

    { id: "dev-bp-monitor", name: "Omron HEM-7120 BP Monitor", composition: "Fully Automatic Digital Arm BP Machine", brand: "Omron Healthcare", category: "Devices", pack: "1 Unit + Cuff + Warranty", mrp: 2490, price: 1990, rx: false, inStock: true, image: "images/products/dev-bp-monitor.jpg" },
    { id: "dev-glucometer", name: "Accu-Chek Active Sugar Machine", composition: "Blood Glucose Meter Kit + 10 Free Strips", brand: "Roche Diabetes", category: "Devices", pack: "1 Glucometer Kit", mrp: 1299, price: 1075, rx: false, inStock: true, image: "images/products/dev-glucometer.jpg" },
    { id: "dev-accu-chek", name: "Accu-Chek Active 50 Strips", composition: "Blood Glucose Test Strips", brand: "Roche Diabetes", category: "Devices", pack: "Box of 50 Strips", mrp: 1099, price: 925, rx: false, inStock: true, image: "images/products/dev-accu-chek.jpg" },
    { id: "dev-thermometer", name: "Dr. Morepen Thermometer", composition: "Digital Clinical Fever Thermometer", brand: "Morepen Labs", category: "Devices", pack: "1 Unit (With Case)", mrp: 195, price: 159, rx: false, inStock: true, image: "images/products/dev-thermometer.jpg" },
    { id: "dev-oximeter", name: "Dr. Trust Pulse Oximeter", composition: "Fingertip SpO2 & Pulse Rate Monitor", brand: "Dr. Trust", category: "Devices", pack: "1 Unit + Batteries", mrp: 1499, price: 1199, rx: false, inStock: true, image: "images/products/dev-oximeter.jpg" },

    { id: "surg-dressing-kit", name: "Sterile Surgical Dressing & Bandage Kit", composition: "Gauze + Micropore Tape + Antiseptic Pad (30% OFF)", brand: "Romsons / 3M", category: "Surgical", pack: "Complete Dressing Pack", mrp: 200, price: 140, rx: false, inStock: true, image: "images/products/surg-dressing-kit.jpg" },
    { id: "surg-iv-cannula", name: "Romsons IV Cannula & Infusion Set", composition: "Sterile Disposable Surgical Set (30% OFF)", brand: "Romsons", category: "Surgical", pack: "Pack of 2 Sets", mrp: 180, price: 126, rx: false, inStock: true, image: "images/products/surg-iv-cannula.jpg" },
    { id: "surg-n95-mask", name: "3-Ply Surgical & N95 Mask Pack", composition: "Hospital Grade Melt-Blown Protection (30% OFF)", brand: "3M / Kare", category: "Surgical", pack: "Box of 20 Masks", mrp: 250, price: 175, rx: false, inStock: true, image: "images/products/surg-n95-mask.jpg" }
  ]
};
