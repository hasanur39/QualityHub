import type { QuizQuestion } from '../types';

export const QUALITY_100_QUESTIONS: readonly QuizQuestion[] = [
  {
    "id": "gq1",
    "cat": "quality",
    "qEn": "What does AQL stand for in garment inspection?",
    "qBn": "গার্মেন্টস ইন্সপেকশনে একিউএল-এর পূর্ণরূপ কী?",
    "optsEn": [
      "Average Quality Level",
      "Acceptable Quality Limit",
      "Actual Quantity Limit",
      "Approved Quality Line"
    ],
    "optsBn": [
      "এভারেজ কোয়ালিটি লেভেল",
      "অ্যাক্সেপ্টেবল কোয়ালিটি লিমিট",
      "অ্যাকচুয়াল কোয়ান্টিটি লিমিট",
      "অ্যাপ্রুভড কোয়ালিটি লাইন"
    ],
    "ans": 1
  },
  {
    "id": "gq2",
    "cat": "quality",
    "qEn": "On a lot of 3,200 garments with General Inspection Level II, what is the sample size?",
    "qBn": "৩,২০০ পিস লটে সাধারণ পরিদর্শন স্তর ২ অনুযায়ী স্যাম্পল সাইজ কত?",
    "optsEn": [
      "80 pieces",
      "125 pieces",
      "200 pieces",
      "315 pieces"
    ],
    "optsBn": [
      "৮০ পিস",
      "১২৫ পিস",
      "২০০ পিস",
      "৩১৫ পিস"
    ],
    "ans": 1
  },
  {
    "id": "gq3",
    "cat": "quality",
    "qEn": "In an FRI of 125 shirts (Major AQL 2.5: Ac 7, Re 8; Minor AQL 4.0: Ac 10, Re 11), 7 Major and 12 Minor defects are found. What is the decision?",
    "qBn": "১২৫ পিস শার্টের এফআরআই-তে ৭টি মেজর ও ১২টি মাইনর ডিফেক্ট পাওয়া গেলে সিদ্ধান্ত কী হবে?",
    "optsEn": [
      "Accept the lot",
      "Reject the lot",
      "Re-iron only",
      "Pass with warning"
    ],
    "optsBn": [
      "লট গ্রহণ করা হবে",
      "লট বাতিল করা হবে",
      "শুধু পুনরায় আয়রন করা হবে",
      "সতর্কতা দিয়ে পাস করা হবে"
    ],
    "ans": 1
  },
  {
    "id": "gq4",
    "cat": "quality",
    "qEn": "A raw needle hole on the visible front chest of a knit polo shirt is classified as:",
    "qBn": "নিট পোলো শার্টের সামনের দৃশ্যমান অংশে কাঁচা নিডল হোল কোন ধরনের ডিফেক্ট?",
    "optsEn": [
      "Critical defect",
      "Major defect",
      "Minor defect",
      "No defect"
    ],
    "optsBn": [
      "ক্রিটিক্যাল ডিফেক্ট",
      "মেজর ডিফেক্ট",
      "মাইনর ডিফেক্ট",
      "কোনো ডিফেক্ট নয়"
    ],
    "ans": 1
  },
  {
    "id": "gq5",
    "cat": "quality",
    "qEn": "Which defect on a children's hoodie is universally treated as a Critical defect?",
    "qBn": "শিশুদের হুডির কোন ডিফেক্টটি সাধারণত ক্রিটিক্যাল ডিফেক্ট হিসেবে ধরা হয়?",
    "optsEn": [
      "Slightly uneven hem",
      "Exposed functional neck drawstring",
      "Extra thread end",
      "Light crease mark"
    ],
    "optsBn": [
      "সামান্য অসমান হেম",
      "ঝুঁকিপূর্ণ গলার ড্রস্ট্রিং",
      "বাড়তি সুতার মাথা",
      "হালকা ভাঁজের দাগ"
    ],
    "ans": 1
  },
  {
    "id": "gq6",
    "cat": "quality",
    "qEn": "What does DHU stand for in sewing line quality control?",
    "qBn": "সেলাই লাইনের কোয়ালিটি কন্ট্রোলে ডিএইচইউ-এর পূর্ণরূপ কী?",
    "optsEn": [
      "Defects Per Hundred Units",
      "Daily Hourly Utility",
      "Damaged Hangtag Unit",
      "Direct Handover Unit"
    ],
    "optsBn": [
      "প্রতি ১০০ ইউনিটে ডিফেক্টের সংখ্যা",
      "ডেইলি আওয়ারলি ইউটিলিটি",
      "ড্যামেজড হ্যাংট্যাগ ইউনিট",
      "ডিরেক্ট হ্যান্ডওভার ইউনিট"
    ],
    "ans": 0
  },
  {
    "id": "gq7",
    "cat": "quality",
    "qEn": "If 200 garments are inspected and 14 total defects are found (including one garment with 2 defects), what is the DHU?",
    "qBn": "২০০টি গার্মেন্টস চেক করে মোট ১৪টি ডিফেক্ট পাওয়া গেলে (একটিতে ২টি থাকলেও) ডিএইচইউ কত?",
    "optsEn": [
      "3.5 DHU",
      "7.0 DHU",
      "14.0 DHU",
      "28.0 DHU"
    ],
    "optsBn": [
      "৩.৫ ডিএইচইউ (ডিএইচইউ)",
      "৭.০ ডিএইচইউ (ডিএইচইউ)",
      "১৪.০ ডিএইচইউ (ডিএইচইউ)",
      "২৮.০ ডিএইচইউ (ডিএইচইউ)"
    ],
    "ans": 1
  },
  {
    "id": "gq8",
    "cat": "quality",
    "qEn": "How does DHU differ from Percentage Defective?",
    "qBn": "শতকরা ত্রুটি থেকে ডিএইচইউ-এর মূল পার্থক্য কী?",
    "optsEn": [
      "DHU counts every defect, even multiple on one piece",
      "DHU only counts major defects",
      "DHU is only used in cutting",
      "There is no difference"
    ],
    "optsBn": [
      "ডিএইচইউ প্রতিটি ডিফেক্ট গোনে, এক পিসে একাধিক থাকলেও",
      "ডিএইচইউ শুধু মেজর ডিফেক্ট গোনে",
      "ডিএইচইউ শুধু কাটিংয়ে ব্যবহৃত হয়",
      "কোনো পার্থক্য নেই"
    ],
    "ans": 0
  },
  {
    "id": "gq9",
    "cat": "quality",
    "qEn": "What is the main difference between QC and QA in a garments factory?",
    "qBn": "গার্মেন্টস ফ্যাক্টরিতে কিউসি এবং কিউএ-এর মূল পার্থক্য কী?",
    "optsEn": [
      "QC checks output; QA builds prevention systems",
      "QC is for export; QA is for local",
      "QC counts fabric; QA counts cartons",
      "Both mean the exact same thing"
    ],
    "optsBn": [
      "কিউসি আউটপুট চেক করে; কিউএ প্রতিরোধ ব্যবস্থা গড়ে তোলে",
      "কিউসি এক্সপোর্টের জন্য; কিউএ লোকালের জন্য",
      "কিউসি কাপড় গোনে; কিউএ কার্টন গোনে",
      "দুটির অর্থ একই"
    ],
    "ans": 0
  },
  {
    "id": "gq10",
    "cat": "quality",
    "qEn": "What does FRI stand for in garment quality inspection?",
    "qBn": "গার্মেন্টস কোয়ালিটি ইন্সপেকশনে এফআরআই-এর পূর্ণরূপ কী?",
    "optsEn": [
      "Final Random Inspection",
      "First Row Inspection",
      "Fabric Roll Inspection",
      "Finishing Room Inspection"
    ],
    "optsBn": [
      "ফাইনাল র‍্যান্ডম ইন্সপেকশন",
      "ফার্স্ট রো ইন্সপেকশন",
      "ফ্যাব্রিক রোল ইন্সপেকশন",
      "ফিনিশিং রুম ইন্সপেকশন"
    ],
    "ans": 0
  },
  {
    "id": "gq11",
    "cat": "quality",
    "qEn": "What does DUPRO stand for?",
    "qBn": "ডিউপ্রো-এর পূর্ণরূপ কী?",
    "optsEn": [
      "During Production Inspection",
      "Dual Process Review",
      "Duplicate Production Order",
      "Direct Product Output"
    ],
    "optsBn": [
      "ডিউরিং প্রোডাকশন ইন্সপেকশন",
      "ডুয়াল প্রসেস রিভিউ",
      "ডুপ্লিকেট প্রোডাকশন অর্ডার",
      "ডিরেক্ট প্রোডাক্ট আউটপুট"
    ],
    "ans": 0
  },
  {
    "id": "gq12",
    "cat": "quality",
    "qEn": "How is a non-functioning main zipper on a jacket typically classified?",
    "qBn": "জ্যাকেটের মূল জিপার ঠিকমতো কাজ না করলে তা সাধারণত কী হিসেবে শ্রেণীবদ্ধ হয়?",
    "optsEn": [
      "Minor defect",
      "Major defect",
      "Acceptable variation",
      "Packing defect"
    ],
    "optsBn": [
      "মাইনর ডিফেক্ট",
      "মেজর ডিফেক্ট",
      "গ্রহণযোগ্য ভিন্নতা",
      "প্যাকিং ডিফেক্ট"
    ],
    "ans": 1
  },
  {
    "id": "gq13",
    "cat": "quality",
    "qEn": "A small stain inside a pocket bag that is hidden during normal wear is treated as:",
    "qBn": "পকেটের ভেতরের ব্যাগে এমন ছোট দাগ যা স্বাভাবিক ব্যবহারে দেখা যায় না, তা কীভাবে বিবেচিত হয়?",
    "optsEn": [
      "More severe than a front chest stain",
      "Lower severity than a visible exterior defect",
      "Always a critical defect",
      "Automatic lot rejection"
    ],
    "optsBn": [
      "সামনের বুকের দাগের চেয়ে বেশি গুরুতর",
      "দৃশ্যমান বাইরের ডিফেক্টের চেয়ে কম গুরুতর",
      "সর্বদা ক্রিটিক্যাল ডিফেক্ট",
      "স্বয়ংক্রিয়ভাবে লট বাতিল"
    ],
    "ans": 1
  },
  {
    "id": "gq14",
    "cat": "quality",
    "qEn": "Why must random AQL samples be picked from different cartons and positions?",
    "qBn": "র‍্যান্ডম একিউএল স্যাম্পল বিভিন্ন কার্টন ও অবস্থান থেকে নেওয়া জরুরি কেন?",
    "optsEn": [
      "To represent the whole lot fairly",
      "To save time for packers",
      "Because top cartons are empty",
      "To avoid measuring garments"
    ],
    "optsBn": [
      "পুরো লটের সঠিক প্রতিনিধিত্ব নিশ্চিত করতে",
      "প্যাকারদের সময় বাঁচাতে",
      "উপরের কার্টন খালি থাকে বলে",
      "গার্মেন্টস না মাপার জন্য"
    ],
    "ans": 0
  },
  {
    "id": "gq15",
    "cat": "quality",
    "qEn": "What does CAPA stand for in quality management?",
    "qBn": "কোয়ালিটি ম্যানেজমেন্টে কাপা-এর পূর্ণরূপ কী?",
    "optsEn": [
      "Corrective and Preventive Action",
      "Central Apparel Production Audit",
      "Cutting and Packing Area",
      "Carton and Polybag Approval"
    ],
    "optsBn": [
      "কারেক্টিভ অ্যান্ড প্রিভেন্টিভ অ্যাকশন",
      "সেন্ট্রাল অ্যাপরেল প্রোডাকশন অডিট",
      "কাটিং অ্যান্ড প্যাকিং এরিয়া",
      "কার্টন অ্যান্ড পলিব্যাগ অ্যাপ্রুভাল"
    ],
    "ans": 0
  },
  {
    "id": "gq16",
    "cat": "quality",
    "qEn": "Why is a Gold Seal Sample kept on the sewing line and inspection table?",
    "qBn": "সেলাই লাইন ও ইন্সপেকশন টেবিলে গোল্ড সিল স্যাম্পল রাখার মূল উদ্দেশ্য কী?",
    "optsEn": [
      "As the approved reference standard for quality",
      "For operators to practice stitching",
      "To pack inside the first carton",
      "To check fabric GSM"
    ],
    "optsBn": [
      "কোয়ালিটির অনুমোদিত রেফারেন্স স্ট্যান্ডার্ড হিসেবে",
      "অপারেটরদের সেলাই প্র্যাকটিসের জন্য",
      "প্রথম কার্টনে প্যাক করার জন্য",
      "ফ্যাব্রিক জিএসএম চেক করার জন্য"
    ],
    "ans": 0
  },
  {
    "id": "gq17",
    "cat": "quality",
    "qEn": "What is the purpose of a defect log or tally sheet?",
    "qBn": "ডিফেক্ট লগ বা ট্যালি শিটের কাজ কী?",
    "optsEn": [
      "Track defect types, counts, and trends",
      "Calculate worker salary",
      "Measure carton weight",
      "Print shipping marks"
    ],
    "optsBn": [
      "ডিফেক্টের ধরন, সংখ্যা ও প্রবণতা রেকর্ড করা",
      "শ্রমিকের বেতন হিসাব করা",
      "কার্টনের ওজন মাপা",
      "শিপিং মার্ক প্রিন্ট করা"
    ],
    "ans": 0
  },
  {
    "id": "gq18",
    "cat": "quality",
    "qEn": "Why must reworked garments be re-inspected before packing?",
    "qBn": "রিওয়ার্ক করা গার্মেন্টস প্যাকিংয়ের আগে পুনরায় চেক করা হয় কেন?",
    "optsEn": [
      "To confirm the fix worked without new damage",
      "To add extra hangtags",
      "To reduce fabric shrinkage",
      "To change the size label"
    ],
    "optsBn": [
      "ত্রুটি ঠিক হয়েছে কি না এবং নতুন ক্ষতি হয়নি কি না নিশ্চিত করতে",
      "বাড়তি হ্যাংট্যাগ লাগাতে",
      "কাপড়ের শ্রিংকেজ কমাতে",
      "সাইজ লেবেল বদলাতে"
    ],
    "ans": 0
  },
  {
    "id": "gq19",
    "cat": "quality",
    "qEn": "If Major and Minor defects pass AQL but 18 of 125 pieces fail measurement tolerance, what is the result?",
    "qBn": "মেজর ও মাইনর ডিফেক্টে পাস করলেও ১২৫টির মধ্যে ১৮টি পিস মাপের টলারেন্সে ফেল করলে কী হয়?",
    "optsEn": [
      "Lot can still fail measurement criteria",
      "Measurement failure is ignored",
      "Lot automatically passes",
      "Only minor defects matter"
    ],
    "optsBn": [
      "মাপের শর্তে লট ফেল করতে পারে",
      "মাপের ত্রুটি উপেক্ষা করা হয়",
      "লট স্বয়ংক্রিয়ভাবে পাস হয়",
      "শুধু মাইনর ডিফেক্ট গুরুত্বপূর্ণ"
    ],
    "ans": 0
  },
  {
    "id": "gq20",
    "cat": "quality",
    "qEn": "Misaligned placket buttonholes causing buckling on a shirt front are typically a:",
    "qBn": "শার্টের সামনের অংশে বাটনহোল অসামঞ্জস্যপূর্ণ হয়ে কুঁচকে গেলে তা সাধারণত কী?",
    "optsEn": [
      "Major defect",
      "Minor defect",
      "Fabric GSM issue",
      "Polybag issue"
    ],
    "optsBn": [
      "মেজর ডিফেক্ট",
      "মাইনর ডিফেক্ট",
      "ফ্যাব্রিক জিএসএম সমস্যা",
      "পলিব্যাগ সমস্যা"
    ],
    "ans": 0
  },
  {
    "id": "gq21",
    "cat": "quality",
    "qEn": "What does BOM stand for in garment documentation?",
    "qBn": "গার্মেন্টস ডকুমেন্টেশনে বিওএম-এর পূর্ণরূপ কী?",
    "optsEn": [
      "Bill of Materials",
      "Batch of Measurements",
      "Basic Order Manual",
      "Bundle Overlock Machine"
    ],
    "optsBn": [
      "বিল অব ম্যাটেরিয়ালস",
      "ব্যাচ অব মেজারমেন্টস",
      "বেসিক অর্ডার ম্যানুয়াল",
      "বান্ডল ওভারলক মেশিন"
    ],
    "ans": 0
  },
  {
    "id": "gq22",
    "cat": "quality",
    "qEn": "What is a TOP sample (Production Sample)?",
    "qBn": "টপ স্যাম্পল (প্রোডাকশন স্যাম্পল) কী নির্দেশ করে?",
    "optsEn": [
      "Sample made from actual bulk fabric and trims",
      "A rough hand-sketched pattern",
      "A washed sample only",
      "A damaged carton sample"
    ],
    "optsBn": [
      "আসল বাল্ক ফ্যাব্রিক ও ট্রিমস দিয়ে তৈরি স্যাম্পল",
      "হাতে আঁকা রাফ প্যাটার্ন",
      "শুধু ওয়াশ করা স্যাম্পল",
      "ক্ষতিগ্রস্ত কার্টনের স্যাম্পল"
    ],
    "ans": 0
  },
  {
    "id": "gq23",
    "cat": "quality",
    "qEn": "Why is batch/lot traceability important after shipment?",
    "qBn": "শিপমেন্টের পর ব্যাচ বা লট ট্রেসেবিলিটি গুরুত্বপূর্ণ কেন?",
    "optsEn": [
      "To pinpoint affected rolls, lines, and dates",
      "To avoid using barcodes",
      "To skip metal detection",
      "To increase carton height"
    ],
    "optsBn": [
      "ক্ষতিগ্রস্ত রোল, লাইন ও তারিখ দ্রুত শনাক্ত করতে",
      "বারকোড এড়াতে",
      "মেটাল ডিটেকশন বাদ দিতে",
      "কার্টনের উচ্চতা বাড়াতে"
    ],
    "ans": 0
  },
  {
    "id": "gq24",
    "cat": "quality",
    "qEn": "Why is end-of-line (EOL) inspection alone not enough?",
    "qBn": "শুধু এন্ড-অব-লাইন (ইওএল) ইন্সপেকশন কেন যথেষ্ট নয়?",
    "optsEn": [
      "It catches defects after many pieces are made",
      "It cannot check measurements",
      "It is done before cutting",
      "It ignores thread color"
    ],
    "optsBn": [
      "অনেক পিস তৈরি হয়ে যাওয়ার পর ত্রুটি ধরা পড়ে",
      "এটি মাপ চেক করতে পারে না",
      "এটি কাটিংয়ের আগে করা হয়",
      "এটি সুতার রঙ উপেক্ষা করে"
    ],
    "ans": 0
  },
  {
    "id": "gq25",
    "cat": "quality",
    "qEn": "What is the main difference between Line QC and DUPRO/FRI?",
    "qBn": "লাইন কিউসি এবং ডিউপ্রো/এফআরআই-এর মূল পার্থক্য কী?",
    "optsEn": [
      "Line QC is daily production control; DUPRO/FRI are milestone audits",
      "Line QC is outside the factory",
      "DUPRO is only for fabric",
      "FRI happens before sewing"
    ],
    "optsBn": [
      "লাইন কিউসি দৈনিক নিয়ন্ত্রণ; ডিউপ্রো/এফআরআই মাইলস্টোন অডিট",
      "লাইন কিউসি ফ্যাক্টরির বাইরে হয়",
      "ডিউপ্রো শুধু ফ্যাব্রিকের জন্য",
      "এফআরআই সেলাইয়ের আগে হয়"
    ],
    "ans": 0
  },
  {
    "id": "gq26",
    "cat": "quality",
    "qEn": "What does GSM stand for in textiles?",
    "qBn": "টেক্সটাইলে জিএসএম-এর পূর্ণরূপ কী?",
    "optsEn": [
      "Grams per Square Meter",
      "Garment Size Measurement",
      "General Sewing Method",
      "Grade Standard Material"
    ],
    "optsBn": [
      "গ্রাম পার স্কয়ার মিটার",
      "গার্মেন্টস সাইজ মেজারমেন্ট",
      "জেনারেল সুইং মেথড",
      "গ্রেড স্ট্যান্ডার্ড ম্যাটেরিয়াল"
    ],
    "ans": 0
  },
  {
    "id": "gq27",
    "cat": "quality",
    "qEn": "Which tool cuts a standard circular specimen for fabric GSM testing?",
    "qBn": "ফ্যাব্রিক জিএসএম পরীক্ষার জন্য নির্দিষ্ট বৃত্তাকার স্যাম্পল কাটতে কোন যন্ত্র ব্যবহৃত হয়?",
    "optsEn": [
      "GSM circular cutter",
      "Seam ripper",
      "Chalk wheel",
      "Steam iron"
    ],
    "optsBn": [
      "জিএসএম সার্কুলার কাটার",
      "সিম রিপার",
      "চক হুইল",
      "স্টিম আয়রন"
    ],
    "ans": 0
  },
  {
    "id": "gq28",
    "cat": "quality",
    "qEn": "What is the primary purpose of the 4-Point System (ASTM D5430)?",
    "qBn": "৪-পয়েন্ট সিস্টেম (এএসটিএম ডি৫৪৩০)-এর মূল উদ্দেশ্য কী?",
    "optsEn": [
      "Score fabric defects by length",
      "Measure garment chest width",
      "Test button pull force",
      "Check carton barcode"
    ],
    "optsBn": [
      "দৈর্ঘ্য অনুযায়ী ফ্যাব্রিক ডিফেক্টে পয়েন্ট দেওয়া",
      "গার্মেন্টসের চেস্ট মাপা",
      "বাটনের পুল ফোর্স মাপা",
      "কার্টনের বারকোড চেক করা"
    ],
    "ans": 0
  },
  {
    "id": "gq29",
    "cat": "quality",
    "qEn": "In the 4-Point System, what is the maximum penalty for one continuous defect in one linear yard?",
    "qBn": "৪-পয়েন্ট সিস্টেম-এ এক লিনিয়ার ইয়ার্ডে একটি একটানা ডিফেক্টের সর্বোচ্চ পয়েন্ট কত?",
    "optsEn": [
      "2 points",
      "4 points",
      "6 points",
      "8 points"
    ],
    "optsBn": [
      "২ পয়েন্ট",
      "৪ পয়েন্ট",
      "৬ পয়েন্ট",
      "৮ পয়েন্ট"
    ],
    "ans": 1
  },
  {
    "id": "gq30",
    "cat": "quality",
    "qEn": "What is 'crocking' in textile testing?",
    "qBn": "টেক্সটাইল পরীক্ষায় 'ক্রকিং' বলতে কী বোঝায়?",
    "optsEn": [
      "Color transfer by rubbing",
      "Fabric shrinking in hot water",
      "Seam opening under tension",
      "Yarn twisting in knitting"
    ],
    "optsBn": [
      "ঘষার ফলে রঙ স্থানান্তর হওয়া",
      "গরম পানিতে কাপড় সংকুচিত হওয়া",
      "টানে সেলাই খুলে যাওয়া",
      "নিটিংয়ে সুতা পাকিয়ে যাওয়া"
    ],
    "ans": 0
  },
  {
    "id": "gq31",
    "cat": "quality",
    "qEn": "Why is relaxation time needed after unrolling/spreading knit fabric before cutting?",
    "qBn": "নিট ফ্যাব্রিক বিছানোর পর কাটিংয়ের আগে রিল্যাক্সেশন টাইম দেওয়া হয় কেন?",
    "optsEn": [
      "To release tension and prevent shrinkage",
      "To dry the fabric",
      "To iron out creases",
      "To count rolls"
    ],
    "optsBn": [
      "টান মুক্ত করে পরবর্তী শ্রিংকেজ কমাতে",
      "কাপড় শুকাতে",
      "ভাঁজ তুলতে",
      "রোল গুনতে"
    ],
    "ans": 0
  },
  {
    "id": "gq32",
    "cat": "quality",
    "qEn": "What is the main risk if pattern pieces are placed 15 degrees off grain when 0 degrees is required?",
    "qBn": "০ ডিগ্রি গ্রেইন চাহিদার জায়গায় ১৫ ডিগ্রি বাঁকা করে প্যাটার্ন বসালে প্রধান ঝুঁকি কী?",
    "optsEn": [
      "Garment skewing and drape distortion",
      "Higher GSM",
      "Brighter color",
      "Stronger buttons"
    ],
    "optsBn": [
      "গার্মেন্টস বেঁকে যাওয়া ও ড্র্যাপ নষ্ট হওয়া",
      "জিএসএম বেড়ে যাওয়া",
      "রঙ বেশি উজ্জ্বল হওয়া",
      "বাটন বেশি শক্ত হওয়া"
    ],
    "ans": 0
  },
  {
    "id": "gq33",
    "cat": "quality",
    "qEn": "What is 'shading' within a single finished garment?",
    "qBn": "একটি তৈরি গার্মেন্টসের ভেতরে 'শেডিং' বলতে কী বোঝায়?",
    "optsEn": [
      "Color difference across panels",
      "Extra seam allowance",
      "Tighter stitch density",
      "Long care label"
    ],
    "optsBn": [
      "বিভিন্ন প্যানেলের মধ্যে রঙের পার্থক্য",
      "বাড়তি সিম অ্যালাউন্স",
      "বেশি স্টিচ ডেনসিটি",
      "লম্বা কেয়ার লেবেল"
    ],
    "ans": 0
  },
  {
    "id": "gq34",
    "cat": "quality",
    "qEn": "Why is shade matching done under standardized lighting like D65?",
    "qBn": "ডি৬৫-এর মতো স্ট্যান্ডার্ড আলোয় শেড ম্যাচিং করা হয় কেন?",
    "optsEn": [
      "To prevent metamerism lighting bias",
      "To save electricity",
      "To warm the fabric",
      "To dry ink"
    ],
    "optsBn": [
      "আলোর প্রভাবে রঙের ভ্রম (মেটামেরিজম) এড়াতে",
      "বিদ্যুৎ বাঁচাতে",
      "কাপড় গরম করতে",
      "কালি শুকাতে"
    ],
    "ans": 0
  },
  {
    "id": "gq35",
    "cat": "quality",
    "qEn": "What is the purpose of 'shade sorting' or ply numbering before sewing?",
    "qBn": "সেলাইয়ের আগে শেড সর্টিং বা প্লাই নম্বর দেওয়ার উদ্দেশ্য কী?",
    "optsEn": [
      "Keep matching shades and layers together",
      "Reduce operator count",
      "Skip endline check",
      "Increase carton size"
    ],
    "optsBn": [
      "একই শেড ও লেয়ারের প্যানেল একসাথে রাখা",
      "অপারেটর কমানো",
      "এন্ডলাইন চেক বাদ দেওয়া",
      "কার্টনের সাইজ বাড়ানো"
    ],
    "ans": 0
  },
  {
    "id": "gq36",
    "cat": "quality",
    "qEn": "What is a 'slub' or 'thick place' in fabric inspection?",
    "qBn": "ফ্যাব্রিক ইন্সপেকশনে 'স্লাব' বা 'থিক প্লেস' কী?",
    "optsEn": [
      "An abnormally thick section of yarn",
      "A missing button",
      "A torn polybag",
      "A crooked barcode"
    ],
    "optsBn": [
      "সুতার অস্বাভাবিকভাবে মোটা অংশ",
      "অনুপস্থিত বাটন",
      "ছেঁড়া পলিব্যাগ",
      "বাঁকা বারকোড"
    ],
    "ans": 0
  },
  {
    "id": "gq37",
    "cat": "quality",
    "qEn": "What is 'bow' in woven or knitted fabric?",
    "qBn": "ওভেন বা নিট ফ্যাব্রিকে 'বো' বলতে কী বোঝায়?",
    "optsEn": [
      "Arcing or curving of crosswise lines",
      "Fabric tearing at edge",
      "Color fading in sun",
      "Loose button thread"
    ],
    "optsBn": [
      "আড়াআড়ি সুতা বা কোর্স লাইনের ধনুকের মতো বাঁক",
      "কিনারা ছিঁড়ে যাওয়া",
      "রোদে রঙ চটে যাওয়া",
      "আলগা বাটন সুতা"
    ],
    "ans": 0
  },
  {
    "id": "gq38",
    "cat": "quality",
    "qEn": "What is 'skew' in fabric quality inspection?",
    "qBn": "ফ্যাব্রিক কোয়ালিটি ইন্সপেকশনে 'স্কিউ' কী?",
    "optsEn": [
      "Angled distortion of crosswise yarns/courses",
      "High GSM reading",
      "Clean seam finish",
      "Exact measurement"
    ],
    "optsBn": [
      "আড়াআড়ি সুতা বা কোর্সের কৌণিক বিকৃতি",
      "বেশি জিএসএম রিডিং",
      "পরিষ্কার সেলাই",
      "সঠিক মাপ"
    ],
    "ans": 0
  },
  {
    "id": "gq39",
    "cat": "quality",
    "qEn": "Why is a 'wash test' run on initial bulk garments?",
    "qBn": "প্রাথমিক বাল্ক গার্মেন্টসে 'ওয়াশ টেস্ট' করা হয় কেন?",
    "optsEn": [
      "Check shrinkage, shade change, and wash effect",
      "Test carton drop strength",
      "Check needle point type",
      "Measure thread cone weight"
    ],
    "optsBn": [
      "শ্রিংকেজ, শেড পরিবর্তন ও ওয়াশ ইফেক্ট যাচাই করতে",
      "কার্টনের ড্রপ শক্তি দেখতে",
      "নিডল পয়েন্ট দেখতে",
      "সুতার কোনের ওজন মাপতে"
    ],
    "ans": 0
  },
  {
    "id": "gq40",
    "cat": "quality",
    "qEn": "What is 'pilling' on a garment surface?",
    "qBn": "গার্মেন্টসের উপরিভাগে 'পিলিং' কী?",
    "optsEn": [
      "Small tangled fiber balls on the surface",
      "Missing stitch",
      "Broken zipper teeth",
      "Crooked collar point"
    ],
    "optsBn": [
      "উপরিভাগে জট পাকানো ছোট আঁশের বল",
      "বাদ পড়া সেলাই",
      "ভাঙা জিপার দাঁত",
      "বাঁকা কলার পয়েন্ট"
    ],
    "ans": 0
  },
  {
    "id": "gq41",
    "cat": "quality",
    "qEn": "What is 'layer shifting' or 'step cutting' in the cutting room?",
    "qBn": "কাটিং রুমে 'লেয়ার শিফটিং' বা 'স্টেপ কাটিং' কী?",
    "optsEn": [
      "Misaligned or stepped fabric layers during cutting",
      "Folding shirts neatly",
      "Checking barcode scan",
      "Adjusting steam pressure"
    ],
    "optsBn": [
      "কাটার সময় কাপড়ের লেয়ার সরে গিয়ে ধাপ তৈরি হওয়া",
      "শার্ট সুন্দরভাবে ভাঁজ করা",
      "বারকোড স্ক্যান চেক করা",
      "স্টিম প্রেসার ঠিক করা"
    ],
    "ans": 0
  },
  {
    "id": "gq42",
    "cat": "quality",
    "qEn": "What does CAD stand for in pattern and cutting operations?",
    "qBn": "প্যাটার্ন ও কাটিংয়ে ক্যাড-এর পূর্ণরূপ কী?",
    "optsEn": [
      "Computer-Aided Design",
      "Central Apparel Division",
      "Carton Assembly Detail",
      "Cutting Accuracy Device"
    ],
    "optsBn": [
      "কম্পিউটার-এইডেড ডিজাইন",
      "সেন্ট্রাল অ্যাপরেল ডিভিশন",
      "কার্টন অ্যাসেম্বলি ডিটেইল",
      "কাটিং অ্যাকুরেসি ডিভাইস"
    ],
    "ans": 0
  },
  {
    "id": "gq43",
    "cat": "quality",
    "qEn": "What is 'shrinkage' after garment washing?",
    "qBn": "ওয়াশের পর গার্মেন্টসের 'শ্রিঙ্কেজ' কী?",
    "optsEn": [
      "Dimensional contraction after laundering",
      "Increase in fabric width",
      "Change in button color",
      "Extra stitching on hem"
    ],
    "optsBn": [
      "ধোয়ার পর মাপে সংকুচিত হয়ে যাওয়া",
      "কাপড়ের প্রস্থ বেড়ে যাওয়া",
      "বাটনের রঙ বদলানো",
      "হেমে বাড়তি সেলাই"
    ],
    "ans": 0
  },
  {
    "id": "gq44",
    "cat": "quality",
    "qEn": "If a knit shirt shrinks 6% in length when max allowed shrinkage is 4%, what is the issue?",
    "qBn": "সর্বোচ্চ ৪% শ্রিংকেজ অনুমোদিত থাকলে ৬% শ্রিংক করলে কী সমস্যা হয়?",
    "optsEn": [
      "Fails buyer shrinkage specification",
      "Improves fit automatically",
      "Reduces GSM to zero",
      "No issue at all"
    ],
    "optsBn": [
      "বায়ারের শ্রিংকেজ স্পেসিফিকেশন অমান্য করে",
      "ফিট স্বয়ংক্রিয়ভাবে ভালো হয়",
      "জিএসএম শূন্য হয়ে যায়",
      "কোনো সমস্যাই নয়"
    ],
    "ans": 0
  },
  {
    "id": "gq45",
    "cat": "quality",
    "qEn": "What is a 'tuck' or 'miss' stitch in circular knitting?",
    "qBn": "সার্কুলার নিটিংয়ে 'টাক' বা 'মিস' স্টিচ কী?",
    "optsEn": [
      "Knitting needle loop variation",
      "Extra collar button",
      "Crooked carton label",
      "Over-pressed cuff"
    ],
    "optsBn": [
      "নিটিং নিডলের লুপ গঠনে ত্রুটি বা বাদ পড়া",
      "বাড়তি কলার বাটন",
      "বাঁকা কার্টন লেবেল",
      "বেশি আয়রন করা কাফ"
    ],
    "ans": 0
  },
  {
    "id": "gq46",
    "cat": "quality",
    "qEn": "Why is fusible interlining tested before bulk collar/cuff production?",
    "qBn": "কলার বা কাফের বাল্ক প্রোডাকশনের আগে ফিউজিবল ইন্টারলাইনিং পরীক্ষা করা হয় কেন?",
    "optsEn": [
      "To prevent delamination and bubbling",
      "To increase carton weight",
      "To shorten sewing time",
      "To change thread color"
    ],
    "optsBn": [
      "লেয়ার খুলে যাওয়া ও ফোস্কা পড়া রোধ করতে",
      "কার্টনের ওজন বাড়াতে",
      "সেলাইয়ের সময় কমাতে",
      "সুতার রঙ বদলাতে"
    ],
    "ans": 0
  },
  {
    "id": "gq47",
    "cat": "quality",
    "qEn": "Which yarn/fabric property often causes leg twist ('torque') in denim or twill?",
    "qBn": "ডেনিম বা টুইল কাপড়ে লেগ টুইস্ট বা টর্কের প্রধান কারণ কী?",
    "optsEn": [
      "Yarn twist and fabric spirality",
      "Carton tape width",
      "Hangtag string length",
      "Polybag thickness"
    ],
    "optsBn": [
      "সুতার পাক ও কাপড়ের স্পাইরালিটি",
      "কার্টন টেপের প্রস্থ",
      "হ্যাংট্যাগ সুতার দৈর্ঘ্য",
      "পলিব্যাগের পুরুত্ব"
    ],
    "ans": 0
  },
  {
    "id": "gq48",
    "cat": "quality",
    "qEn": "What is 'seam allowance' in garment construction?",
    "qBn": "গার্মেন্টস কনস্ট্রাকশনে 'সিম অ্যালাউন্স' কী?",
    "optsEn": [
      "Fabric width between seam line and raw edge",
      "Total garment length",
      "Number of buttons",
      "Iron temperature"
    ],
    "optsBn": [
      "সেলাই লাইন ও কাঁচা কিনারার মাঝের কাপড়ের প্রস্থ",
      "গার্মেন্টসের মোট দৈর্ঘ্য",
      "বাটনের সংখ্যা",
      "আয়রনের তাপমাত্রা"
    ],
    "ans": 0
  },
  {
    "id": "gq49",
    "cat": "quality",
    "qEn": "If a 0.50\" seam allowance is sewn at 0.25\" on side seams, what happens to garment width?",
    "qBn": "সাইড সিমে ০.৫০\" এর বদলে ০.২৫\" সিম অ্যালাউন্স দিলে গার্মেন্টসের প্রস্থে কী ঘটে?",
    "optsEn": [
      "Finished width becomes wider than spec",
      "Finished width becomes narrower",
      "Length becomes zero",
      "No change occurs"
    ],
    "optsBn": [
      "নির্ধারিত মাপের চেয়ে প্রস্থ বড় হয়ে যায়",
      "প্রস্থ ছোট হয়ে যায়",
      "দৈর্ঘ্য শূন্য হয়",
      "কোনো পরিবর্তন হয় না"
    ],
    "ans": 0
  },
  {
    "id": "gq50",
    "cat": "quality",
    "qEn": "Which key tech pack item guides a QC during measurement and construction checks?",
    "qBn": "মাপ ও কনস্ট্রাকশন চেকের সময় টেক প্যাক-এর কোন অংশটি সবচেয়ে জরুরি?",
    "optsEn": [
      "Measurement specs, tolerances, and POM",
      "Shipping vessel name",
      "Bank account details",
      "Worker attendance sheet"
    ],
    "optsBn": [
      "মেজারমেন্ট স্পেক, টলারেন্স ও পিওএম",
      "জাহাজের নাম",
      "ব্যাংক হিসাবের তথ্য",
      "শ্রমিকের হাজিরা খাতা"
    ],
    "ans": 0
  },
  {
    "id": "gq51",
    "cat": "quality",
    "qEn": "What is the main purpose of a pilot/PP run (5–10 pieces) before bulk sewing?",
    "qBn": "বাল্ক সেলাইয়ের আগে ৫–১০ পিসের পাইলট বা পিপি রানের মূল উদ্দেশ্য কী?",
    "optsEn": [
      "Validate method, trims, fit, and bottlenecks",
      "Pack goods for export",
      "Print master cartons",
      "Replace quality inspectors"
    ],
    "optsBn": [
      "পদ্ধতি, ট্রিমস, ফিট ও বটলনেক যাচাই করা",
      "এক্সপোর্টের জন্য প্যাক করা",
      "মাস্টার কার্টন প্রিন্ট করা",
      "কোয়ালিটি ইন্সপেক্টর বদলানো"
    ],
    "ans": 0
  },
  {
    "id": "gq52",
    "cat": "quality",
    "qEn": "What does SPI stand for in garment stitching?",
    "qBn": "গার্মেন্টস সেলাইয়ে এসপিআই-এর পূর্ণরূপ কী?",
    "optsEn": [
      "Stitches Per Inch",
      "Seam Pressure Index",
      "Standard Pattern Inch",
      "Single Ply Inspection"
    ],
    "optsBn": [
      "প্রতি ইঞ্চিতে স্টিচের সংখ্যা",
      "সিম প্রেসার ইনডেক্স",
      "স্ট্যান্ডার্ড প্যাটার্ন ইঞ্চি",
      "সিঙ্গেল প্লাই ইন্সপেকশন"
    ],
    "ans": 0
  },
  {
    "id": "gq53",
    "cat": "quality",
    "qEn": "When 'skipped stitches' repeat on a lockstitch (301) machine, what should be checked first?",
    "qBn": "লকস্টিচ (৩০১) মেশিনে বারবার 'স্কিপড স্টিচ' হলে প্রথমে কী চেক করা উচিত?",
    "optsEn": [
      "Needle size, point type, and threading",
      "Carton barcode",
      "Hangtag price",
      "Polybag size"
    ],
    "optsBn": [
      "নিডল সাইজ, পয়েন্ট ও থ্রেডিং",
      "কার্টনের বারকোড",
      "হ্যাংট্যাগের দাম",
      "পলিব্যাগের সাইজ"
    ],
    "ans": 0
  },
  {
    "id": "gq54",
    "cat": "quality",
    "qEn": "What causes thread loops on the top or bottom of a lockstitch seam?",
    "qBn": "লকস্টিচ সেলাইয়ের ওপর বা নিচে সুতার লুপ হওয়ার সাধারণ কারণ কী?",
    "optsEn": [
      "Unbalanced needle or bobbin thread tension",
      "Wrong size label",
      "Wet floor",
      "Extra button"
    ],
    "optsBn": [
      "নিডল বা ববিন থ্রেড টেনশনের ভারসাম্যহীনতা",
      "ভুল সাইজ লেবেল",
      "ভেজা মেঝে",
      "বাড়তি বাটন"
    ],
    "ans": 0
  },
  {
    "id": "gq55",
    "cat": "quality",
    "qEn": "Asymmetrical left and right collar points on a woven shirt often trace back to:",
    "qBn": "ওভেন শার্টের বাম ও ডান কলার পয়েন্ট অসমান হলে তার সম্ভাব্য উৎস কী?",
    "optsEn": [
      "Collar molding, fusing, or cutting",
      "Polybag sealing",
      "Barcode printing",
      "Master carton strapping"
    ],
    "optsBn": [
      "কলার মোল্ডিং, ফিউজ বা কাটিং ত্রুটি",
      "পলিব্যাগ সিলিং",
      "বারকোড প্রিন্ট",
      "মাস্টার কার্টন স্ট্র্যাপিং"
    ],
    "ans": 0
  },
  {
    "id": "gq56",
    "cat": "quality",
    "qEn": "What is 'run-off' or 'dropped stitch' on an overlock/coverstitch seam?",
    "qBn": "ওভারলক বা কাভারস্টিচ সিমে 'রান-অফ' বা 'ড্রপড স্টিচ' কী?",
    "optsEn": [
      "Stitch line running off the fabric edge or dropping",
      "Clean overlock edge",
      "Exact SPI match",
      "Flat collar"
    ],
    "optsBn": [
      "কাপড়ের কিনারা থেকে সেলাই সরে যাওয়া বা বাদ পড়া",
      "পরিষ্কার ওভারলক কিনারা",
      "সঠিক এসপিআই মিল",
      "সমান কলার"
    ],
    "ans": 0
  },
  {
    "id": "gq57",
    "cat": "quality",
    "qEn": "What is the risk of sewing a shirt button with an overly loose/long thread shank?",
    "qBn": "শার্টের বাটন অতিরিক্ত আলগা বা লম্বা সুতার শ্যাঙ্ক দিয়ে লাগালে কী ঝুঁকি হয়?",
    "optsEn": [
      "Snagging and premature button loss",
      "Better fabric drape",
      "Lower GSM",
      "Faster packing"
    ],
    "optsBn": [
      "আটকে গিয়ে বাটন ছিঁড়ে যাওয়ার ঝুঁকি",
      "কাপড়ের ড্র্যাপ ভালো হয়",
      "জিএসএম কমে যায়",
      "প্যাকিং দ্রুত হয়"
    ],
    "ans": 0
  },
  {
    "id": "gq58",
    "cat": "quality",
    "qEn": "What is 'needle cutting' or seam damage along a stitch line?",
    "qBn": "সেলাই লাইনের পাশে 'নিডল কাটিং' বা সিম ড্যামেজ কী?",
    "optsEn": [
      "Needle or feed dog cutting fabric yarns",
      "Neatly pressed seam",
      "Correct tension balance",
      "Clean hem"
    ],
    "optsBn": [
      "নিডল বা ফিড ডগ কাপড়ের সুতা কেটে ছোট ছিদ্র করা",
      "সুন্দর আয়রন করা সিম",
      "সঠিক টেনশন ব্যালেন্স",
      "পরিষ্কার হেম"
    ],
    "ans": 0
  },
  {
    "id": "gq59",
    "cat": "quality",
    "qEn": "What does 'INLINE inspection' focus on?",
    "qBn": "'ইনলাইন পরিদর্শন' কীসের ওপর নজর দেয়?",
    "optsEn": [
      "Active sewing operations on the line",
      "Packed export containers",
      "Raw yarn spinning",
      "Warehouse rent"
    ],
    "optsBn": [
      "লাইনে চলমান সেলাই প্রক্রিয়া",
      "প্যাক করা এক্সপোর্ট কন্টেইনার",
      "কাঁচা সুতা স্পিনিং",
      "গুদামের ভাড়া"
    ],
    "ans": 0
  },
  {
    "id": "gq60",
    "cat": "quality",
    "qEn": "What does 'ENDLINE inspection' focus on?",
    "qBn": "'এন্ডলাইন পরিদর্শন' কীসের ওপর নজর দেয়?",
    "optsEn": [
      "Completed garments coming off the sewing line",
      "Uncut fabric rolls",
      "Sewing machine oil",
      "Buyer invoice"
    ],
    "optsBn": [
      "সেলাই লাইন থেকে বের হওয়া সম্পূর্ণ গার্মেন্টস",
      "না কাটা ফ্যাব্রিক রোল",
      "সেলাই মেশিনের তেল",
      "বায়ার ইনভয়েস"
    ],
    "ans": 0
  },
  {
    "id": "gq61",
    "cat": "quality",
    "qEn": "Why must a garment be laid flat smoothly without pulling when measuring?",
    "qBn": "গার্মেন্টস মাপার সময় টানাটানি না করে সমতলভাবে বিছানো হয় কেন?",
    "optsEn": [
      "To avoid artificial stretching and measurement error",
      "To save tape measure",
      "To wrinkle the fabric",
      "To change size"
    ],
    "optsBn": [
      "কৃত্রিম টান ও মাপের ভুল এড়াতে",
      "ফিতা বাঁচাতে",
      "কাপড় কুঁচকাতে",
      "সাইজ বদলাতে"
    ],
    "ans": 0
  },
  {
    "id": "gq62",
    "cat": "quality",
    "qEn": "What causes 'puckering' along a straight seam on lightweight woven fabric?",
    "qBn": "হালকা ওভেন কাপড়ের সোজা সিমে 'পাকারিং' হওয়ার সাধারণ কারণ কী?",
    "optsEn": [
      "Excessive thread tension or feeding mismatch",
      "Proper needle point",
      "Clean bobbin",
      "Accurate grainline"
    ],
    "optsBn": [
      "অতিরিক্ত থ্রেড টেনশন বা ফিডিংয়ের অমিল",
      "সঠিক নিডল পয়েন্ট",
      "পরিষ্কার ববিন",
      "সঠিক গ্রেইনলাইন"
    ],
    "ans": 0
  },
  {
    "id": "gq63",
    "cat": "quality",
    "qEn": "What is an 'open seam' on an overlock edge?",
    "qBn": "ওভারলক কিনারায় 'ওপেন সিম' বলতে কী বোঝায়?",
    "optsEn": [
      "Loose or un-interlocked stitches opening under pull",
      "Tightly locked stitch",
      "Even topstitch",
      "Clean trim"
    ],
    "optsBn": [
      "আলগা বা ঠিকমতো লক না হওয়া সেলাই টানে খুলে যাওয়া",
      "শক্তভাবে লক করা সেলাই",
      "সমান টপস্টিচ",
      "পরিষ্কার ট্রিম"
    ],
    "ans": 0
  },
  {
    "id": "gq64",
    "cat": "quality",
    "qEn": "Why is checking waistband circumference and inseam length together important on trousers?",
    "qBn": "ট্রাউজারে ওয়েস্টব্যান্ড ও ইনসিম একসাথে চেক করা গুরুত্বপূর্ণ কেন?",
    "optsEn": [
      "To verify fit and cut/stitch accuracy",
      "To test water resistance",
      "To count pockets",
      "To check carton color"
    ],
    "optsBn": [
      "ফিট এবং কাটিং ও সেলাইয়ের নির্ভুলতা যাচাই করতে",
      "পানিরোধক ক্ষমতা যাচাই করতে",
      "পকেট গুনতে",
      "কার্টনের রঙ দেখতে"
    ],
    "ans": 0
  },
  {
    "id": "gq65",
    "cat": "quality",
    "qEn": "What is a 'bottleneck' operation in a sewing line?",
    "qBn": "সেলাই লাইনে 'বটলনেক' অপারেশন কী?",
    "optsEn": [
      "The slowest operation limiting overall line output",
      "The fastest ironing station",
      "The final packing table",
      "The trim store"
    ],
    "optsBn": [
      "সবচেয়ে ধীরগতির কাজ যা পুরো লাইনের আউটপুট সীমিত করে",
      "সবচেয়ে দ্রুত আয়রন স্টেশন",
      "শেষ প্যাকিং টেবিল",
      "ট্রিম স্টোর"
    ],
    "ans": 0
  },
  {
    "id": "gq66",
    "cat": "quality",
    "qEn": "What often happens when heavy WIP piles up in front of an operator?",
    "qBn": "অপারেটরের সামনে অতিরিক্ত ডব্লিউআইপি জমে গেলে কী ঝুঁকি বাড়ে?",
    "optsEn": [
      "Rushed work, handling marks, and defects",
      "Higher quality score",
      "Zero thread waste",
      "Faster drying"
    ],
    "optsBn": [
      "তাড়াহুড়ো, হ্যান্ডলিং দাগ ও ডিফেক্ট বাড়ে",
      "কোয়ালিটি স্কোর বেড়ে যায়",
      "সুতার অপচয় শূন্য হয়",
      "দ্রুত শুকানো হয়"
    ],
    "ans": 0
  },
  {
    "id": "gq67",
    "cat": "quality",
    "qEn": "What is 'twin needle' or 'double needle' stitching commonly used for on T-shirts?",
    "qBn": "টি-শার্টে 'টুইন নিডল' বা 'ডাবল নিডল' স্টিচ সাধারণত কীসের জন্য ব্যবহৃত হয়?",
    "optsEn": [
      "Hems, sleeves, and decorative seams",
      "Attaching barcodes",
      "Sealing polybags",
      "Weighing cartons"
    ],
    "optsBn": [
      "হেম, হাতা ও ডেকোরেটিভ সিমে",
      "বারকোড লাগাতে",
      "পলিব্যাগ সিল করতে",
      "কার্টন ওজন করতে"
    ],
    "ans": 0
  },
  {
    "id": "gq68",
    "cat": "quality",
    "qEn": "What does WIP stand for in garment manufacturing?",
    "qBn": "গার্মেন্টস ম্যানুফ্যাকচারিংয়ে ডব্লিউআইপি-এর পূর্ণরূপ কী?",
    "optsEn": [
      "Work In Progress",
      "Weekly Inspection Plan",
      "Woven Inspection Point",
      "Worker Incentive Program"
    ],
    "optsBn": [
      "ওয়ার্ক ইন প্রোগ্রেস",
      "উইকলি ইন্সপেকশন প্ল্যান",
      "ওভেন ইন্সপেকশন পয়েন্ট",
      "ওয়ার্কার ইনসেন্টিভ প্রোগ্রাম"
    ],
    "ans": 0
  },
  {
    "id": "gq69",
    "cat": "quality",
    "qEn": "What does SMV stand for in apparel manufacturing?",
    "qBn": "অ্যাপরেল ম্যানুফ্যাকচারিংয়ে এসএমভি-এর পূর্ণরূপ কী?",
    "optsEn": [
      "Standard Minute Value",
      "Sewing Machine Voltage",
      "Sample Measurement Value",
      "Shipment Manifest Volume"
    ],
    "optsBn": [
      "স্ট্যান্ডার্ড মিনিট ভ্যালু",
      "সুইং মেশিন ভোল্টেজ",
      "স্যাম্পল মেজারমেন্ট ভ্যালু",
      "শিপমেন্ট ম্যানিফেস্ট ভলিউম"
    ],
    "ans": 0
  },
  {
    "id": "gq70",
    "cat": "quality",
    "qEn": "Why is checking hem circumference and tension important on a knit T-shirt?",
    "qBn": "নিট টি-শার্টে হেমের পরিধি ও টেনশন চেক করা গুরুত্বপূর্ণ কেন?",
    "optsEn": [
      "To prevent flaring, tight hem, or waviness",
      "To change fabric GSM",
      "To print hangtags",
      "To fold cartons"
    ],
    "optsBn": [
      "ছড়িয়ে যাওয়া, আঁটসাঁট হওয়া বা ঢেউ খেলানো রোধ করতে",
      "ফ্যাব্রিক জিএসএম বদলাতে",
      "হ্যাংট্যাগ প্রিন্ট করতে",
      "কার্টন ভাঁজ করতে"
    ],
    "ans": 0
  },
  {
    "id": "gq71",
    "cat": "quality",
    "qEn": "How should a QC measure a garment with a dropped shoulder or high-low hem?",
    "qBn": "ড্রপড শোল্ডার বা হাই-লো হেমের গার্মেন্টস কীভাবে মাপা উচিত?",
    "optsEn": [
      "Follow exact POM points shown in the tech pack",
      "Guess from memory",
      "Measure diagonally only",
      "Skip measurement"
    ],
    "optsBn": [
      "টেক প্যাক-এ দেওয়া নির্দিষ্ট পিওএম অনুযায়ী",
      "অনুমান করে",
      "শুধু কোণাকুণিভাবে",
      "মাপ বাদ দিয়ে"
    ],
    "ans": 0
  },
  {
    "id": "gq72",
    "cat": "quality",
    "qEn": "What does HPS stand for in garment measurement specs?",
    "qBn": "গার্মেন্টস মেজারমেন্ট স্পেসিফিকেশনে এইচপিএস-এর পূর্ণরূপ কী?",
    "optsEn": [
      "High Point Shoulder",
      "Heavy Press System",
      "Half Pattern Size",
      "Horizontal Placket Stitch"
    ],
    "optsBn": [
      "হাই পয়েন্ট শোল্ডার",
      "হেভি প্রেস সিস্টেম",
      "হাফ প্যাটার্ন সাইজ",
      "হরাইজোন্টাল প্ল্যাকেট স্টিচ"
    ],
    "ans": 0
  },
  {
    "id": "gq73",
    "cat": "quality",
    "qEn": "Why check fly/placket alignment and coverage on a woven garment?",
    "qBn": "ওভেন গার্মেন্টসে ফ্লাই বা প্ল্যাকেটের অ্যালাইনমেন্ট ও কভারেজ চেক করা হয় কেন?",
    "optsEn": [
      "For neat closure and hiding zipper/hardware",
      "To increase carton weight",
      "To test fabric GSM",
      "To remove care labels"
    ],
    "optsBn": [
      "পরিপাটি ক্লোজার ও জিপার/হার্ডওয়্যার ঢাকতে",
      "কার্টনের ওজন বাড়াতে",
      "জিএসএম যাচাই করতে",
      "কেয়ার লেবেল সরাতে"
    ],
    "ans": 0
  },
  {
    "id": "gq74",
    "cat": "quality",
    "qEn": "What should a QC do when a brand-new style or fabric starts on a line?",
    "qBn": "নতুন স্টাইল বা ফ্যাব্রিক লাইনে শুরু হলে কিউসি-এর করণীয় কী?",
    "optsEn": [
      "Check first-piece, specs, and potential risks",
      "Wait until packing",
      "Ignore tolerances",
      "Close the line"
    ],
    "optsBn": [
      "ফার্স্ট-পিস, স্পেক ও সম্ভাব্য ঝুঁকি যাচাই করা",
      "প্যাকিং পর্যন্ত অপেক্ষা করা",
      "টলারেন্স উপেক্ষা করা",
      "লাইন বন্ধ করা"
    ],
    "ans": 0
  },
  {
    "id": "gq75",
    "cat": "quality",
    "qEn": "Which set of items defines garment 'workmanship'?",
    "qBn": "গার্মেন্টসের 'ওয়ার্কম্যানশিপ' বলতে মূলত কোন বিষয়গুলো বোঝায়?",
    "optsEn": [
      "Stitching, seams, trims, and neatness",
      "Shipping freight rates",
      "Factory electricity bill",
      "Buyer office location"
    ],
    "optsBn": [
      "সেলাই, সিম, ট্রিমস ও পরিচ্ছন্নতা",
      "শিপিং ভাড়া",
      "ফ্যাক্টরির বিদ্যুৎ বিল",
      "বায়ার অফিসের ঠিকানা"
    ],
    "ans": 0
  },
  {
    "id": "gq76",
    "cat": "quality",
    "qEn": "Why is a metal detector mandatory in finishing for many export buyers?",
    "qBn": "অনেক এক্সপোর্ট বায়ারের ক্ষেত্রে ফিনিশিংয়ে মেটাল ডিটেক্টর বাধ্যতামূলক কেন?",
    "optsEn": [
      "To detect broken needles or metal fragments",
      "To count garments",
      "To press collars",
      "To measure GSM"
    ],
    "optsBn": [
      "ভাঙা নিডল বা ধাতব টুকরো শনাক্ত করতে",
      "গার্মেন্টস গুনতে",
      "কলার আয়রন করতে",
      "জিএসএম মাপতে"
    ],
    "ans": 0
  },
  {
    "id": "gq77",
    "cat": "quality",
    "qEn": "When a broken needle tip is only 70% recovered, what is the immediate QC action?",
    "qBn": "ভাঙা নিডলের ডগার মাত্র ৭০% পাওয়া গেলে কিউসি-এর তাৎক্ষণিক কাজ কী?",
    "optsEn": [
      "Quarantine and scan affected garments/lot",
      "Continue normal packing",
      "Throw away the machine",
      "Ignore the remaining 30%"
    ],
    "optsBn": [
      "সংশ্লিষ্ট গার্মেন্টস বা লট কোয়ারেন্টাইন ও স্ক্যান করা",
      "স্বাভাবিক প্যাকিং চালিয়ে যাওয়া",
      "মেশিন ফেলে দেওয়া",
      "বাকি ৩০% উপেক্ষা করা"
    ],
    "ans": 0
  },
  {
    "id": "gq78",
    "cat": "quality",
    "qEn": "What does a 'barcode scan test' in packing verify?",
    "qBn": "প্যাকিংয়ে 'বারকোড স্ক্যান টেস্ট' কী যাচাই করে?",
    "optsEn": [
      "Scannability and correct product/size data",
      "Fabric elasticity",
      "Steam temperature",
      "Needle sharpness"
    ],
    "optsBn": [
      "স্ক্যানযোগ্যতা ও সঠিক প্রোডাক্ট/সাইজ তথ্য",
      "কাপড়ের স্থিতিস্থাপকতা",
      "স্টিমের তাপমাত্রা",
      "নিডলের ধার"
    ],
    "ans": 0
  },
  {
    "id": "gq79",
    "cat": "quality",
    "qEn": "What is it called when carton contents do not match the packing list or size ratio?",
    "qBn": "কার্টনের ভেতরের পিস প্যাকিং লিস্ট বা সাইজ রেশিওর সাথে না মিললে কী হয়?",
    "optsEn": [
      "Packing or assortment error",
      "Correct shade sort",
      "Passed metal test",
      "Low GSM"
    ],
    "optsBn": [
      "প্যাকিং বা অ্যাসর্টমেন্ট ত্রুটি",
      "সঠিক শেড সর্ট",
      "মেটাল টেস্ট পাস",
      "কম জিএসএম"
    ],
    "ans": 0
  },
  {
    "id": "gq80",
    "cat": "quality",
    "qEn": "What is 'gloss' or 'iron shine' on dark woven garments?",
    "qBn": "গাঢ় রঙের ওভেন গার্মেন্টসে 'গ্লস' বা 'আয়রন শাইন' কী?",
    "optsEn": [
      "Shiny flattened surface from pressing/ironing",
      "Missing buttonhole",
      "Extra pocket",
      "Loose overlock"
    ],
    "optsBn": [
      "আয়রন বা প্রেসিংয়ের ফলে চকচকে হয়ে যাওয়া দাগ",
      "অনুপস্থিত বাটনহোল",
      "বাড়তি পকেট",
      "আলগা ওভারলক"
    ],
    "ans": 0
  },
  {
    "id": "gq81",
    "cat": "quality",
    "qEn": "Why should garments cool/stabilize before folding and polybagging?",
    "qBn": "ভাঁজ ও পলিব্যাগে ভরার আগে গার্মেন্টস ঠান্ডা ও স্থিতিশীল হতে দেওয়া হয় কেন?",
    "optsEn": [
      "To prevent trapped moisture and wrinkling",
      "To increase shipping cost",
      "To shrink the fabric",
      "To fade the color"
    ],
    "optsBn": [
      "আর্দ্রতা আটকে থাকা ও কুঁচকে যাওয়া রোধ করতে",
      "শিপিং খরচ বাড়াতে",
      "কাপড় সংকুচিত করতে",
      "রঙ হালকা করতে"
    ],
    "ans": 0
  },
  {
    "id": "gq82",
    "cat": "quality",
    "qEn": "What can happen if a shipment has incorrect care labels?",
    "qBn": "কেয়ার লেবেলে ভুল তথ্য থাকলে শিপমেন্টে কী হতে পারে?",
    "optsEn": [
      "Legal non-compliance and buyer rejection",
      "Faster customs clearance",
      "Higher fabric GSM",
      "Extra profit margin"
    ],
    "optsBn": [
      "আইনগত জটিলতা ও বায়ারের প্রত্যাখ্যান",
      "দ্রুত কাস্টমস ক্লিয়ারেন্স",
      "বেশি জিএসএম",
      "বাড়তি লাভ"
    ],
    "ans": 0
  },
  {
    "id": "gq83",
    "cat": "quality",
    "qEn": "Which test checks whether snaps, buttons, or rivets stay attached under pull?",
    "qBn": "স্ন্যাপ, বাটন বা রিভেট টানে খুলে যায় কি না তা কোন পরীক্ষায় যাচাই হয়?",
    "optsEn": [
      "Attachment pull strength test",
      "GSM test",
      "Crocking test",
      "Shade sort"
    ],
    "optsBn": [
      "অ্যাটাচমেন্ট পুল স্ট্রেংথ টেস্ট",
      "জিএসএম টেস্ট",
      "ক্রকিং টেস্ট",
      "শেড সর্ট"
    ],
    "ans": 0
  },
  {
    "id": "gq84",
    "cat": "quality",
    "qEn": "If a care label is sewn upside down or unreadable, how is it typically handled?",
    "qBn": "কেয়ার লেবেল উল্টো বা অস্পষ্টভাবে সেলাই হলে সাধারণত কী করা হয়?",
    "optsEn": [
      "Record defect and rework/re-sew properly",
      "Ship as is",
      "Cut off the label",
      "Change the carton size"
    ],
    "optsBn": [
      "ডিফেক্ট রেকর্ড করে সঠিকভাবে রিওয়ার্ক করা হয়",
      "এভাবেই শিপ করা হয়",
      "লেবেল কেটে ফেলা হয়",
      "কার্টন বদলানো হয়"
    ],
    "ans": 0
  },
  {
    "id": "gq85",
    "cat": "quality",
    "qEn": "If oil spots appear on white polo shirts from ironing, what is the first priority?",
    "qBn": "আয়রন থেকে সাদা পোলো শার্টে তেলের দাগ পড়লে প্রথম করণীয় কী?",
    "optsEn": [
      "Check ironing/steam equipment for leaks",
      "Pack the stained shirts",
      "Ignore the stains",
      "Change the hangtag"
    ],
    "optsBn": [
      "আয়রন বা স্টিম যন্ত্রের লিক পরীক্ষা করা",
      "দাগওয়ালা শার্ট প্যাক করা",
      "দাগ উপেক্ষা করা",
      "হ্যাংট্যাগ বদলানো"
    ],
    "ans": 0
  },
  {
    "id": "gq86",
    "cat": "quality",
    "qEn": "Why is iron/press temperature critical for elastane (spandex/Lycra) fabrics?",
    "qBn": "ইলাস্টেন (স্প্যান্ডেক্স/লাইক্রা) কাপড়ে আয়রনের তাপমাত্রা গুরুত্বপূর্ণ কেন?",
    "optsEn": [
      "Excessive heat degrades stretch and recovery",
      "It makes buttons shine",
      "It prints barcodes",
      "It adds pockets"
    ],
    "optsBn": [
      "অতিরিক্ত তাপে স্ট্রেচ ও রিকভারি নষ্ট হয়",
      "বাটন চকচকে হয়",
      "বারকোড প্রিন্ট হয়",
      "পকেট যোগ হয়"
    ],
    "ans": 0
  },
  {
    "id": "gq87",
    "cat": "quality",
    "qEn": "What should a QC check on hoodie drawcords or metal eyelets?",
    "qBn": "হুডির ড্রস্ট্রিং বা মেটাল আইলেটে কিউসি কী চেক করবে?",
    "optsEn": [
      "Secure attachment, safety, and neat finish",
      "Only thread color",
      "Only carton weight",
      "Only barcode number"
    ],
    "optsBn": [
      "মজবুত সংযুক্তি, নিরাপত্তা ও পরিচ্ছন্ন ফিনিশ",
      "শুধু সুতার রঙ",
      "শুধু কার্টনের ওজন",
      "শুধু বারকোড নম্বর"
    ],
    "ans": 0
  },
  {
    "id": "gq88",
    "cat": "quality",
    "qEn": "Why verify carton dimensions and gross/net weight before dispatch?",
    "qBn": "ডিসপ্যাচের আগে কার্টনের মাপ ও ওজন যাচাই করা হয় কেন?",
    "optsEn": [
      "Avoid shipping surcharges and handling damage",
      "Reduce stitch count",
      "Skip metal check",
      "Change fabric GSM"
    ],
    "optsBn": [
      "বাড়তি ফ্রেইট চার্জ ও হ্যান্ডলিং ক্ষতি এড়াতে",
      "স্টিচ কমাতে",
      "মেটাল চেক বাদ দিতে",
      "জিএসএম বদলাতে"
    ],
    "ans": 0
  },
  {
    "id": "gq89",
    "cat": "quality",
    "qEn": "What does '5S' stand for in factory workplace organization?",
    "qBn": "ফ্যাক্টরির কর্মপরিবেশ ব্যবস্থাপনায় '৫এস' কী নির্দেশ করে?",
    "optsEn": [
      "Workplace organization and discipline",
      "Five sewing machines",
      "Five size grades",
      "Five shipping ports"
    ],
    "optsBn": [
      "কর্মক্ষেত্রের সুশৃঙ্খল বিন্যাস ও শৃঙ্খলা",
      "পাঁচটি সেলাই মেশিন",
      "পাঁচটি সাইজ গ্রেড",
      "পাঁচটি শিপিং বন্দর"
    ],
    "ans": 0
  },
  {
    "id": "gq90",
    "cat": "quality",
    "qEn": "What is a 'polybag suffocation warning' in packing QC?",
    "qBn": "প্যাকিং কিউসি-তে 'পলিব্যাগ শ্বাসরোধ সতর্কবার্তা' কী?",
    "optsEn": [
      "Required safety warning text on plastic bags",
      "A type of sewing needle",
      "A measurement tolerance",
      "A fabric defect"
    ],
    "optsBn": [
      "প্লাস্টিক ব্যাগে থাকা বাধ্যতামূলক নিরাপত্তা সতর্কবার্তা",
      "এক ধরনের সেলাই নিডল",
      "এক ধরনের মাপের টলারেন্স",
      "এক ধরনের ফ্যাব্রিক ডিফেক্ট"
    ],
    "ans": 0
  },
  {
    "id": "gq91",
    "cat": "quality",
    "qEn": "How does separating clean finished stock from dirty/unprocessed items help?",
    "qBn": "পরিষ্কার ফিনিশড গার্মেন্টস ও অপরিষ্কার/অপ্রসেসড আইটেম আলাদা রাখলে কী উপকার হয়?",
    "optsEn": [
      "Prevents cross-contamination of dirt, oil, or trims",
      "Increases DHU",
      "Slows down packing",
      "Removes care labels"
    ],
    "optsBn": [
      "ময়লা, তেল বা বাড়তি ট্রিমসের ক্রস-কনট্যামিনেশন রোধ করে",
      "ডিএইচইউ বাড়ায়",
      "প্যাকিং ধীর করে",
      "কেয়ার লেবেল মুছে ফেলে"
    ],
    "ans": 0
  },
  {
    "id": "gq92",
    "cat": "quality",
    "qEn": "In an interview, if a line's collar-attach DHU jumps from 3% to 12%, what is the best response?",
    "qBn": "ইন্টারভিউয়ে কলার অ্যাটাচে ডিএইচইউ ৩% থেকে ১২% হলে সেরা উত্তর কী হবে?",
    "optsEn": [
      "Isolate defects, trace root cause, and retrain/adjust",
      "Blame the buyer",
      "Hide the report",
      "Stop all shipments"
    ],
    "optsBn": [
      "ডিফেক্ট আলাদা করা, মূল কারণ খুঁজে বের করা ও প্রশিক্ষণ/সংশোধন",
      "বায়ারকে দোষ দেওয়া",
      "রিপোর্ট গোপন করা",
      "সব শিপমেন্ট বন্ধ করা"
    ],
    "ans": 0
  },
  {
    "id": "gq93",
    "cat": "quality",
    "qEn": "How should you respond if production pressures you to pass a borderline lot?",
    "qBn": "বর্ডারলাইন লট পাস করার জন্য প্রোডাকশনের চাপ এলে কী করা উচিত?",
    "optsEn": [
      "Follow quality standards and escalate objectively",
      "Pass it quietly",
      "Delete the defect log",
      "Argumentatively insult staff"
    ],
    "optsBn": [
      "কোয়ালিটি স্ট্যান্ডার্ড মানা ও তথ্যভিত্তিকভাবে ঊর্ধ্বতনকে জানানো",
      "চুপচাপ পাস করে দেওয়া",
      "ডিফেক্ট লগ মুছে ফেলা",
      "অশোভন আচরণ করা"
    ],
    "ans": 0
  },
  {
    "id": "gq94",
    "cat": "quality",
    "qEn": "How do you separate a true root cause from a recurring symptom?",
    "qBn": "বারবার আসা উপসর্গ ও আসল মূল কারণ (মূল কারণ) কীভাবে আলাদা করবেন?",
    "optsEn": [
      "Trace why the process allowed the error to happen",
      "Look only at the final garment",
      "Guess randomly",
      "Ignore repeat defects"
    ],
    "optsBn": [
      "প্রক্রিয়ার কোন দুর্বলতায় ত্রুটি ঘটছে তা খুঁজে বের করে",
      "শুধু শেষ গার্মেন্টস দেখে",
      "অনুমানের ভিত্তিতে",
      "পুনরাবৃত্ত ডিফেক্ট উপেক্ষা করে"
    ],
    "ans": 0
  },
  {
    "id": "gq95",
    "cat": "quality",
    "qEn": "Why do interviewers ask about a defect you caught that saved time or money?",
    "qBn": "ইন্টারভিউয়ে এমন ডিফেক্টের কথা কেন জিজ্ঞেস করা হয় যা সময় বা অর্থ বাঁচিয়েছে?",
    "optsEn": [
      "To assess proactive problem-solving and impact",
      "To test typing speed",
      "To check shoe size",
      "To count years only"
    ],
    "optsBn": [
      "সক্রিয় সমস্যা সমাধানের দক্ষতা ও প্রভাব যাচাই করতে",
      "টাইপিং গতি যাচাই করতে",
      "জুতার সাইজ জানতে",
      "শুধু চাকরির বছর গুনতে"
    ],
    "ans": 0
  },
  {
    "id": "gq96",
    "cat": "quality",
    "qEn": "Which answer shows strong QA value when asked 'Why hire you?'",
    "qBn": "'কেন আপনাকে নিয়োগ দেব?' প্রশ্নে কোন উত্তরটি শক্তিশালী কিউএ মান দেখায়?",
    "optsEn": [
      "Data-driven prevention, standards, and clear teamwork",
      "Never speaking to production",
      "Guessing specs without tech pack",
      "Ignoring minor issues"
    ],
    "optsBn": [
      "তথ্যভিত্তিক প্রতিরোধ, স্ট্যান্ডার্ড মানা ও কার্যকর সমন্বয়",
      "প্রোডাকশনের সাথে কথা না বলা",
      "টেক প্যাক ছাড়া মাপ অনুমান করা",
      "মাইনর সমস্যা উপেক্ষা করা"
    ],
    "ans": 0
  },
  {
    "id": "gq97",
    "cat": "quality",
    "qEn": "Which skill combination is most essential across cutting, sewing, and finishing QA?",
    "qBn": "কাটিং, সেলাই ও ফিনিশিং কিউএ-তে কোন দক্ষতার সমন্বয় সবচেয়ে জরুরি?",
    "optsEn": [
      "Standards knowledge, defect root-cause analysis, and communication",
      "Only memorizing colors",
      "Only folding cartons",
      "Only counting buttons"
    ],
    "optsBn": [
      "স্ট্যান্ডার্ড জ্ঞান, মূল কারণ বিশ্লেষণ ও যোগাযোগ",
      "শুধু রঙ মুখস্থ করা",
      "শুধু কার্টন ভাঁজ করা",
      "শুধু বাটন গোনা"
    ],
    "ans": 0
  },
  {
    "id": "gq98",
    "cat": "quality",
    "qEn": "If a garment is 1.0\" (2.5 cm) smaller than spec with a +/- 0.5\" (1.3 cm) tolerance, what is its status?",
    "qBn": "টলারেন্স ± ০.৫\" হলে এবং মাপ ১.০\" ছোট হলে স্ট্যাটাস কী?",
    "optsEn": [
      "Out of tolerance",
      "Within tolerance",
      "Zero error",
      "Oversized"
    ],
    "optsBn": [
      "আউট অব টলারেন্স",
      "উইদিন টলারেন্স",
      "ত্রুটিহীন",
      "ওভারসাইজড"
    ],
    "ans": 0
  },
  {
    "id": "gq99",
    "cat": "quality",
    "qEn": "Why is early inline detection better than late endline detection?",
    "qBn": "শেষ মুহূর্তের এন্ডলাইন চেকের চেয়ে শুরুতে ইনলাইন চেক ভালো কেন?",
    "optsEn": [
      "Prevents mass rework and saves fabric/time",
      "Eliminates the need for tech packs",
      "Stops needle breakage completely",
      "Replaces final inspection"
    ],
    "optsBn": [
      "বড় আকারের রিওয়ার্ক ঠেকায় এবং কাপড় ও সময় বাঁচায়",
      "টেক প্যাক-এর প্রয়োজন শেষ করে",
      "নিডল ভাঙা পুরোপুরি বন্ধ করে",
      "ফাইনাল ইন্সপেকশন বদলে দেয়"
    ],
    "ans": 0
  },
  {
    "id": "gq100",
    "cat": "quality",
    "qEn": "What is the ultimate goal of Garments Quality Assurance?",
    "qBn": "গার্মেন্টস কোয়ালিটি অ্যাসুরেন্সের মূল লক্ষ্য কী?",
    "optsEn": [
      "Deliver conforming products consistently and prevent defects",
      "Maximize defects per hundred units",
      "Delay buyer shipments",
      "Skip lab tests"
    ],
    "optsBn": [
      "নিয়মিত মানসম্মত পণ্য সরবরাহ ও ত্রুটি প্রতিরোধ করা",
      "ডিএইচইউ বাড়ানো",
      "বায়ার শিপমেন্ট বিলম্বিত করা",
      "ল্যাব টেস্ট বাদ দেওয়া"
    ],
    "ans": 0
  }
];
