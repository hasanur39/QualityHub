import type { QuizQuestion } from '../types';

// Standard Group — QRTP-2026 Measurement Sheet (94 Exact Bidirectional Bilingual MCQs)
export const MEASUREMENT_94_QUESTIONS: readonly QuizQuestion[] = [
  {
    "id": "mq1",
    "cat": "tape",
    "qEn": "1/8\" = ?",
    "qBn": "1/8\" = ?",
    "optsEn": [
      "Three Suta",
      "Two Suta",
      "Four and a Half Suta",
      "One Suta"
    ],
    "optsBn": [
      "তিন সুতা",
      "দুই সুতা",
      "সাড়ে চার সুতা",
      "এক সুতা"
    ],
    "ans": 3,
    "expEn": "1\" (8 Divisions): 1/8\" = One Suta",
    "expBn": "১\" (আট ভাগ): 1/8\" = এক সুতা"
  },
  {
    "id": "mq2",
    "cat": "tape",
    "qEn": "One Suta = ?",
    "qBn": "এক সুতা = ?",
    "optsEn": [
      "1\"",
      "13/16\"",
      "1/8\"",
      "15/16\""
    ],
    "optsBn": [
      "1\"",
      "13/16\"",
      "1/8\"",
      "15/16\""
    ],
    "ans": 2,
    "expEn": "1\" (8 Divisions): One Suta = 1/8\"",
    "expBn": "১\" (আট ভাগ): এক সুতা = 1/8\""
  },
  {
    "id": "mq3",
    "cat": "tape",
    "qEn": "1/4\" = ?",
    "qBn": "1/4\" = ?",
    "optsEn": [
      "Half Suta",
      "Two and a Half Suta",
      "One Suta",
      "Two Suta"
    ],
    "optsBn": [
      "হাফ সুতা",
      "আড়াই সুতা",
      "এক সুতা",
      "দুই সুতা"
    ],
    "ans": 3,
    "expEn": "1\" (8 Divisions): 1/4\" = Two Suta",
    "expBn": "১\" (আট ভাগ): 1/4\" = দুই সুতা"
  },
  {
    "id": "mq4",
    "cat": "tape",
    "qEn": "Two Suta = ?",
    "qBn": "দুই সুতা = ?",
    "optsEn": [
      "1/4\"",
      "11/16\"",
      "3/8\"",
      "1\""
    ],
    "optsBn": [
      "1/4\"",
      "11/16\"",
      "3/8\"",
      "1\""
    ],
    "ans": 0,
    "expEn": "1\" (8 Divisions): Two Suta = 1/4\"",
    "expBn": "১\" (আট ভাগ): দুই সুতা = 1/4\""
  },
  {
    "id": "mq5",
    "cat": "tape",
    "qEn": "3/8\" = ?",
    "qBn": "3/8\" = ?",
    "optsEn": [
      "Six Suta",
      "Three Suta",
      "Seven and a Half Suta",
      "Two and a Half Suta"
    ],
    "optsBn": [
      "ছয় সুতা",
      "তিন সুতা",
      "সাড়ে সাত সুতা",
      "আড়াই সুতা"
    ],
    "ans": 1,
    "expEn": "1\" (8 Divisions): 3/8\" = Three Suta",
    "expBn": "১\" (আট ভাগ): 3/8\" = তিন সুতা"
  },
  {
    "id": "mq6",
    "cat": "tape",
    "qEn": "Three Suta = ?",
    "qBn": "তিন সুতা = ?",
    "optsEn": [
      "3/8\"",
      "9/16\"",
      "11/16\"",
      "1/16\""
    ],
    "optsBn": [
      "3/8\"",
      "9/16\"",
      "11/16\"",
      "1/16\""
    ],
    "ans": 0,
    "expEn": "1\" (8 Divisions): Three Suta = 3/8\"",
    "expBn": "১\" (আট ভাগ): তিন সুতা = 3/8\""
  },
  {
    "id": "mq7",
    "cat": "tape",
    "qEn": "1/2\" = ?",
    "qBn": "1/2\" = ?",
    "optsEn": [
      "Five and a Half Suta",
      "Two Suta",
      "Four Suta",
      "Seven and a Half Suta"
    ],
    "optsBn": [
      "সাড়ে পাঁচ সুতা",
      "দুই সুতা",
      "চার সুতা",
      "সাড়ে সাত সুতা"
    ],
    "ans": 2,
    "expEn": "1\" (8 Divisions): 1/2\" = Four Suta",
    "expBn": "১\" (আট ভাগ): 1/2\" = চার সুতা"
  },
  {
    "id": "mq8",
    "cat": "tape",
    "qEn": "Four Suta = ?",
    "qBn": "চার সুতা = ?",
    "optsEn": [
      "3/8\"",
      "7/16\"",
      "3/4\"",
      "1/2\""
    ],
    "optsBn": [
      "3/8\"",
      "7/16\"",
      "3/4\"",
      "1/2\""
    ],
    "ans": 3,
    "expEn": "1\" (8 Divisions): Four Suta = 1/2\"",
    "expBn": "১\" (আট ভাগ): চার সুতা = 1/2\""
  },
  {
    "id": "mq9",
    "cat": "tape",
    "qEn": "5/8\" = ?",
    "qBn": "5/8\" = ?",
    "optsEn": [
      "Five Suta",
      "Three Suta",
      "One and a Half Suta",
      "Four Suta"
    ],
    "optsBn": [
      "পাঁচ সুতা",
      "তিন সুতা",
      "দের সুতা",
      "চার সুতা"
    ],
    "ans": 0,
    "expEn": "1\" (8 Divisions): 5/8\" = Five Suta",
    "expBn": "১\" (আট ভাগ): 5/8\" = পাঁচ সুতা"
  },
  {
    "id": "mq10",
    "cat": "tape",
    "qEn": "Five Suta = ?",
    "qBn": "পাঁচ সুতা = ?",
    "optsEn": [
      "7/8\"",
      "7/16\"",
      "9/16\"",
      "5/8\""
    ],
    "optsBn": [
      "7/8\"",
      "7/16\"",
      "9/16\"",
      "5/8\""
    ],
    "ans": 3,
    "expEn": "1\" (8 Divisions): Five Suta = 5/8\"",
    "expBn": "১\" (আট ভাগ): পাঁচ সুতা = 5/8\""
  },
  {
    "id": "mq11",
    "cat": "tape",
    "qEn": "3/4\" = ?",
    "qBn": "3/4\" = ?",
    "optsEn": [
      "Quarter Suta (Powa Suta)",
      "Two Suta",
      "Seven Suta",
      "Six Suta"
    ],
    "optsBn": [
      "পোয়া সুতা",
      "দুই সুতা",
      "সাত সুতা",
      "ছয় সুতা"
    ],
    "ans": 3,
    "expEn": "1\" (8 Divisions): 3/4\" = Six Suta",
    "expBn": "১\" (আট ভাগ): 3/4\" = ছয় সুতা"
  },
  {
    "id": "mq12",
    "cat": "tape",
    "qEn": "Six Suta = ?",
    "qBn": "ছয় সুতা = ?",
    "optsEn": [
      "1/8\"",
      "7/16\"",
      "3/4\"",
      "1\""
    ],
    "optsBn": [
      "1/8\"",
      "7/16\"",
      "3/4\"",
      "1\""
    ],
    "ans": 2,
    "expEn": "1\" (8 Divisions): Six Suta = 3/4\"",
    "expBn": "১\" (আট ভাগ): ছয় সুতা = 3/4\""
  },
  {
    "id": "mq13",
    "cat": "tape",
    "qEn": "7/8\" = ?",
    "qBn": "7/8\" = ?",
    "optsEn": [
      "Seven Suta",
      "Eight Suta",
      "Four Suta",
      "Five and a Half Suta"
    ],
    "optsBn": [
      "সাত সুতা",
      "আট সুতা",
      "চার সুতা",
      "সাড়ে পাঁচ সুতা"
    ],
    "ans": 0,
    "expEn": "1\" (8 Divisions): 7/8\" = Seven Suta",
    "expBn": "১\" (আট ভাগ): 7/8\" = সাত সুতা"
  },
  {
    "id": "mq14",
    "cat": "tape",
    "qEn": "Seven Suta = ?",
    "qBn": "সাত সুতা = ?",
    "optsEn": [
      "7/8\"",
      "1/2\"",
      "9/16\"",
      "3/4\""
    ],
    "optsBn": [
      "7/8\"",
      "1/2\"",
      "9/16\"",
      "3/4\""
    ],
    "ans": 0,
    "expEn": "1\" (8 Divisions): Seven Suta = 7/8\"",
    "expBn": "১\" (আট ভাগ): সাত সুতা = 7/8\""
  },
  {
    "id": "mq15",
    "cat": "tape",
    "qEn": "1\" = ?",
    "qBn": "1\" = ?",
    "optsEn": [
      "Three Suta",
      "Six and a Half Suta",
      "Eight Suta",
      "Two Suta"
    ],
    "optsBn": [
      "তিন সুতা",
      "সাড়ে ছয় সুতা",
      "আট সুতা",
      "দুই সুতা"
    ],
    "ans": 2,
    "expEn": "1\" (8 Divisions): 1\" = Eight Suta",
    "expBn": "১\" (আট ভাগ): 1\" = আট সুতা"
  },
  {
    "id": "mq16",
    "cat": "tape",
    "qEn": "Eight Suta = ?",
    "qBn": "আট সুতা = ?",
    "optsEn": [
      "1\"",
      "1/4\"",
      "5/8\"",
      "9/16\""
    ],
    "optsBn": [
      "1\"",
      "1/4\"",
      "5/8\"",
      "9/16\""
    ],
    "ans": 0,
    "expEn": "1\" (8 Divisions): Eight Suta = 1\"",
    "expBn": "১\" (আট ভাগ): আট সুতা = 1\""
  },
  {
    "id": "mq17",
    "cat": "tape",
    "qEn": "1/8\" (One Suta) = ?",
    "qBn": "1/8\" (এক সুতা) = ?",
    "optsEn": [
      "125 parts",
      "312.5 parts",
      "437.5 parts",
      "375 parts"
    ],
    "optsBn": [
      "১২৫ ভাগ",
      "৩১২.৫ ভাগ",
      "৪৩৭.৫ ভাগ",
      "৩৭৫ ভাগ"
    ],
    "ans": 0,
    "expEn": "1\" (8 Divisions - 1000 Parts): 1/8\" (One Suta) = 125 parts",
    "expBn": "১\" (আট ভাগ - ১০০০ ভাগ): 1/8\" (এক সুতা) = ১২৫ ভাগ"
  },
  {
    "id": "mq18",
    "cat": "tape",
    "qEn": "125 parts = ?",
    "qBn": "১২৫ ভাগ = ?",
    "optsEn": [
      "1/8\" (One Suta)",
      "Eight Suta",
      "Six and a Half Suta",
      "Half Suta"
    ],
    "optsBn": [
      "1/8\" (এক সুতা)",
      "আট সুতা",
      "সাড়ে ছয় সুতা",
      "হাফ সুতা"
    ],
    "ans": 0,
    "expEn": "1\" (8 Divisions - 1000 Parts): 125 parts = 1/8\" (One Suta)",
    "expBn": "১\" (আট ভাগ - ১০০০ ভাগ): ১২৫ ভাগ = 1/8\" (এক সুতা)"
  },
  {
    "id": "mq19",
    "cat": "tape",
    "qEn": "1/4\" (Two Suta) = ?",
    "qBn": "1/4\" (দুই সুতা) = ?",
    "optsEn": [
      "250 parts",
      "1000 parts",
      "875 parts",
      "125 parts"
    ],
    "optsBn": [
      "২৫০ ভাগ",
      "১০০০ ভাগ",
      "৮৭৫ ভাগ",
      "১২৫ ভাগ"
    ],
    "ans": 0,
    "expEn": "1\" (8 Divisions - 1000 Parts): 1/4\" (Two Suta) = 250 parts",
    "expBn": "১\" (আট ভাগ - ১০০০ ভাগ): 1/4\" (দুই সুতা) = ২৫০ ভাগ"
  },
  {
    "id": "mq20",
    "cat": "tape",
    "qEn": "250 parts = ?",
    "qBn": "২৫০ ভাগ = ?",
    "optsEn": [
      "Two and a Half Suta",
      "Seven Suta",
      "1/4\" (Two Suta)",
      "Three Suta"
    ],
    "optsBn": [
      "আড়াই সুতা",
      "সাত সুতা",
      "1/4\" (দুই সুতা)",
      "তিন সুতা"
    ],
    "ans": 2,
    "expEn": "1\" (8 Divisions - 1000 Parts): 250 parts = 1/4\" (Two Suta)",
    "expBn": "১\" (আট ভাগ - ১০০০ ভাগ): ২৫০ ভাগ = 1/4\" (দুই সুতা)"
  },
  {
    "id": "mq21",
    "cat": "tape",
    "qEn": "3/8\" (Three Suta) = ?",
    "qBn": "3/8\" (তিন সুতা) = ?",
    "optsEn": [
      "562.5 parts",
      "1000 parts",
      "437.5 parts",
      "375 parts"
    ],
    "optsBn": [
      "৫৬২.৫ ভাগ",
      "১০০০ ভাগ",
      "৪৩৭.৫ ভাগ",
      "৩৭৫ ভাগ"
    ],
    "ans": 3,
    "expEn": "1\" (8 Divisions - 1000 Parts): 3/8\" (Three Suta) = 375 parts",
    "expBn": "১\" (আট ভাগ - ১০০০ ভাগ): 3/8\" (তিন সুতা) = ৩৭৫ ভাগ"
  },
  {
    "id": "mq22",
    "cat": "tape",
    "qEn": "375 parts = ?",
    "qBn": "৩৭৫ ভাগ = ?",
    "optsEn": [
      "Two Suta",
      "Seven Suta",
      "Seven and a Half Suta",
      "3/8\" (Three Suta)"
    ],
    "optsBn": [
      "দুই সুতা",
      "সাত সুতা",
      "সাড়ে সাত সুতা",
      "3/8\" (তিন সুতা)"
    ],
    "ans": 3,
    "expEn": "1\" (8 Divisions - 1000 Parts): 375 parts = 3/8\" (Three Suta)",
    "expBn": "১\" (আট ভাগ - ১০০০ ভাগ): ৩৭৫ ভাগ = 3/8\" (তিন সুতা)"
  },
  {
    "id": "mq23",
    "cat": "tape",
    "qEn": "1/2\" (Four Suta) = ?",
    "qBn": "1/2\" (চার সুতা) = ?",
    "optsEn": [
      "562.5 parts",
      "625 parts",
      "687.5 parts",
      "500 parts"
    ],
    "optsBn": [
      "৫৬২.৫ ভাগ",
      "৬২৫ ভাগ",
      "৬৮৭.৫ ভাগ",
      "৫০০ ভাগ"
    ],
    "ans": 3,
    "expEn": "1\" (8 Divisions - 1000 Parts): 1/2\" (Four Suta) = 500 parts",
    "expBn": "১\" (আট ভাগ - ১০০০ ভাগ): 1/2\" (চার সুতা) = ৫০০ ভাগ"
  },
  {
    "id": "mq24",
    "cat": "tape",
    "qEn": "500 parts = ?",
    "qBn": "৫০০ ভাগ = ?",
    "optsEn": [
      "Four and a Half Suta",
      "Three and a Half Suta",
      "One and a Half Suta",
      "1/2\" (Four Suta)"
    ],
    "optsBn": [
      "সাড়ে চার সুতা",
      "সাড়ে তিন সুতা",
      "দের সুতা",
      "1/2\" (চার সুতা)"
    ],
    "ans": 3,
    "expEn": "1\" (8 Divisions - 1000 Parts): 500 parts = 1/2\" (Four Suta)",
    "expBn": "১\" (আট ভাগ - ১০০০ ভাগ): ৫০০ ভাগ = 1/2\" (চার সুতা)"
  },
  {
    "id": "mq25",
    "cat": "tape",
    "qEn": "5/8\" (Five Suta) = ?",
    "qBn": "5/8\" (পাঁচ সুতা) = ?",
    "optsEn": [
      "750 parts",
      "1000 parts",
      "625 parts",
      "875 parts"
    ],
    "optsBn": [
      "৭৫০ ভাগ",
      "১০০০ ভাগ",
      "৬২৫ ভাগ",
      "৮৭৫ ভাগ"
    ],
    "ans": 2,
    "expEn": "1\" (8 Divisions - 1000 Parts): 5/8\" (Five Suta) = 625 parts",
    "expBn": "১\" (আট ভাগ - ১০০০ ভাগ): 5/8\" (পাঁচ সুতা) = ৬২৫ ভাগ"
  },
  {
    "id": "mq26",
    "cat": "tape",
    "qEn": "625 parts = ?",
    "qBn": "৬২৫ ভাগ = ?",
    "optsEn": [
      "Five and a Half Suta",
      "5/8\" (Five Suta)",
      "Seven and a Half Suta",
      "Five Suta"
    ],
    "optsBn": [
      "সাড়ে পাঁচ সুতা",
      "5/8\" (পাঁচ সুতা)",
      "সাড়ে সাত সুতা",
      "পাঁচ সুতা"
    ],
    "ans": 1,
    "expEn": "1\" (8 Divisions - 1000 Parts): 625 parts = 5/8\" (Five Suta)",
    "expBn": "১\" (আট ভাগ - ১০০০ ভাগ): ৬২৫ ভাগ = 5/8\" (পাঁচ সুতা)"
  },
  {
    "id": "mq27",
    "cat": "tape",
    "qEn": "3/4\" (Six Suta) = ?",
    "qBn": "3/4\" (ছয় সুতা) = ?",
    "optsEn": [
      "187.5 parts",
      "500 parts",
      "750 parts",
      "625 parts"
    ],
    "optsBn": [
      "১৮৭.৫ ভাগ",
      "৫০০ ভাগ",
      "৭৫০ ভাগ",
      "৬২৫ ভাগ"
    ],
    "ans": 2,
    "expEn": "1\" (8 Divisions - 1000 Parts): 3/4\" (Six Suta) = 750 parts",
    "expBn": "১\" (আট ভাগ - ১০০০ ভাগ): 3/4\" (ছয় সুতা) = ৭৫০ ভাগ"
  },
  {
    "id": "mq28",
    "cat": "tape",
    "qEn": "750 parts = ?",
    "qBn": "৭৫০ ভাগ = ?",
    "optsEn": [
      "3/4\" (Six Suta)",
      "Two and a Half Suta",
      "Six Suta",
      "Two Suta"
    ],
    "optsBn": [
      "3/4\" (ছয় সুতা)",
      "আড়াই সুতা",
      "ছয় সুতা",
      "দুই সুতা"
    ],
    "ans": 0,
    "expEn": "1\" (8 Divisions - 1000 Parts): 750 parts = 3/4\" (Six Suta)",
    "expBn": "১\" (আট ভাগ - ১০০০ ভাগ): ৭৫০ ভাগ = 3/4\" (ছয় সুতা)"
  },
  {
    "id": "mq29",
    "cat": "tape",
    "qEn": "7/8\" (Seven Suta) = ?",
    "qBn": "7/8\" (সাত সুতা) = ?",
    "optsEn": [
      "812.5 parts",
      "875 parts",
      "187.5 parts",
      "437.5 parts"
    ],
    "optsBn": [
      "৮১২.৫ ভাগ",
      "৮৭৫ ভাগ",
      "১৮৭.৫ ভাগ",
      "৪৩৭.৫ ভাগ"
    ],
    "ans": 1,
    "expEn": "1\" (8 Divisions - 1000 Parts): 7/8\" (Seven Suta) = 875 parts",
    "expBn": "১\" (আট ভাগ - ১০০০ ভাগ): 7/8\" (সাত সুতা) = ৮৭৫ ভাগ"
  },
  {
    "id": "mq30",
    "cat": "tape",
    "qEn": "875 parts = ?",
    "qBn": "৮৭৫ ভাগ = ?",
    "optsEn": [
      "Six Suta",
      "One and a Half Suta",
      "Seven Suta",
      "7/8\" (Seven Suta)"
    ],
    "optsBn": [
      "ছয় সুতা",
      "দের সুতা",
      "সাত সুতা",
      "7/8\" (সাত সুতা)"
    ],
    "ans": 3,
    "expEn": "1\" (8 Divisions - 1000 Parts): 875 parts = 7/8\" (Seven Suta)",
    "expBn": "১\" (আট ভাগ - ১০০০ ভাগ): ৮৭৫ ভাগ = 7/8\" (সাত সুতা)"
  },
  {
    "id": "mq31",
    "cat": "tape",
    "qEn": "1\" (Eight Suta) = ?",
    "qBn": "1\" (আট সুতা) = ?",
    "optsEn": [
      "375 parts",
      "687.5 parts",
      "812.5 parts",
      "1000 parts"
    ],
    "optsBn": [
      "৩৭৫ ভাগ",
      "৬৮৭.৫ ভাগ",
      "৮১২.৫ ভাগ",
      "১০০০ ভাগ"
    ],
    "ans": 3,
    "expEn": "1\" (8 Divisions - 1000 Parts): 1\" (Eight Suta) = 1000 parts",
    "expBn": "১\" (আট ভাগ - ১০০০ ভাগ): 1\" (আট সুতা) = ১০০০ ভাগ"
  },
  {
    "id": "mq32",
    "cat": "tape",
    "qEn": "1000 parts = ?",
    "qBn": "১০০০ ভাগ = ?",
    "optsEn": [
      "Three and a Half Suta",
      "Five Suta",
      "1\" (Eight Suta)",
      "Four and a Half Suta"
    ],
    "optsBn": [
      "সাড়ে তিন সুতা",
      "পাঁচ সুতা",
      "1\" (আট সুতা)",
      "সাড়ে চার সুতা"
    ],
    "ans": 2,
    "expEn": "1\" (8 Divisions - 1000 Parts): 1000 parts = 1\" (Eight Suta)",
    "expBn": "১\" (আট ভাগ - ১০০০ ভাগ): ১০০০ ভাগ = 1\" (আট সুতা)"
  },
  {
    "id": "mq33",
    "cat": "tape",
    "qEn": "1/16\" = ?",
    "qBn": "1/16\" = ?",
    "optsEn": [
      "Eight Suta",
      "Five Suta",
      "Half Suta",
      "Seven and a Half Suta"
    ],
    "optsBn": [
      "আট সুতা",
      "পাঁচ সুতা",
      "হাফ সুতা",
      "সাড়ে সাত সুতা"
    ],
    "ans": 2,
    "expEn": "1\" (16 Divisions): 1/16\" = Half Suta",
    "expBn": "১\" (ষোল ভাগ): 1/16\" = হাফ সুতা"
  },
  {
    "id": "mq34",
    "cat": "tape",
    "qEn": "Half Suta = ?",
    "qBn": "হাফ সুতা = ?",
    "optsEn": [
      "7/8\"",
      "1/16\"",
      "5/8\"",
      "3/8\""
    ],
    "optsBn": [
      "7/8\"",
      "1/16\"",
      "5/8\"",
      "3/8\""
    ],
    "ans": 1,
    "expEn": "1\" (16 Divisions): Half Suta = 1/16\"",
    "expBn": "১\" (ষোল ভাগ): হাফ সুতা = 1/16\""
  },
  {
    "id": "mq35",
    "cat": "tape",
    "qEn": "3/16\" = ?",
    "qBn": "3/16\" = ?",
    "optsEn": [
      "One Suta",
      "Four and a Half Suta",
      "Three and a Half Suta",
      "One and a Half Suta"
    ],
    "optsBn": [
      "এক সুতা",
      "সাড়ে চার সুতা",
      "সাড়ে তিন সুতা",
      "দের সুতা"
    ],
    "ans": 3,
    "expEn": "1\" (16 Divisions): 3/16\" = One and a Half Suta",
    "expBn": "১\" (ষোল ভাগ): 3/16\" = দের সুতা"
  },
  {
    "id": "mq36",
    "cat": "tape",
    "qEn": "One and a Half Suta = ?",
    "qBn": "দের সুতা = ?",
    "optsEn": [
      "11/16\"",
      "9/16\"",
      "1/16\"",
      "3/16\""
    ],
    "optsBn": [
      "11/16\"",
      "9/16\"",
      "1/16\"",
      "3/16\""
    ],
    "ans": 3,
    "expEn": "1\" (16 Divisions): One and a Half Suta = 3/16\"",
    "expBn": "১\" (ষোল ভাগ): দের সুতা = 3/16\""
  },
  {
    "id": "mq37",
    "cat": "tape",
    "qEn": "5/16\" = ?",
    "qBn": "5/16\" = ?",
    "optsEn": [
      "Eight Suta",
      "Six Suta",
      "Five and a Half Suta",
      "Two and a Half Suta"
    ],
    "optsBn": [
      "আট সুতা",
      "ছয় সুতা",
      "সাড়ে পাঁচ সুতা",
      "আড়াই সুতা"
    ],
    "ans": 3,
    "expEn": "1\" (16 Divisions): 5/16\" = Two and a Half Suta",
    "expBn": "১\" (ষোল ভাগ): 5/16\" = আড়াই সুতা"
  },
  {
    "id": "mq38",
    "cat": "tape",
    "qEn": "Two and a Half Suta = ?",
    "qBn": "আড়াই সুতা = ?",
    "optsEn": [
      "5/16\"",
      "1/8\"",
      "11/16\"",
      "1/4\""
    ],
    "optsBn": [
      "5/16\"",
      "1/8\"",
      "11/16\"",
      "1/4\""
    ],
    "ans": 0,
    "expEn": "1\" (16 Divisions): Two and a Half Suta = 5/16\"",
    "expBn": "১\" (ষোল ভাগ): আড়াই সুতা = 5/16\""
  },
  {
    "id": "mq39",
    "cat": "tape",
    "qEn": "7/16\" = ?",
    "qBn": "7/16\" = ?",
    "optsEn": [
      "Three Suta",
      "Four and a Half Suta",
      "Seven Suta",
      "Three and a Half Suta"
    ],
    "optsBn": [
      "তিন সুতা",
      "সাড়ে চার সুতা",
      "সাত সুতা",
      "সাড়ে তিন সুতা"
    ],
    "ans": 3,
    "expEn": "1\" (16 Divisions): 7/16\" = Three and a Half Suta",
    "expBn": "১\" (ষোল ভাগ): 7/16\" = সাড়ে তিন সুতা"
  },
  {
    "id": "mq40",
    "cat": "tape",
    "qEn": "Three and a Half Suta = ?",
    "qBn": "সাড়ে তিন সুতা = ?",
    "optsEn": [
      "7/16\"",
      "1/8\"",
      "5/16\"",
      "1\""
    ],
    "optsBn": [
      "7/16\"",
      "1/8\"",
      "5/16\"",
      "1\""
    ],
    "ans": 0,
    "expEn": "1\" (16 Divisions): Three and a Half Suta = 7/16\"",
    "expBn": "১\" (ষোল ভাগ): সাড়ে তিন সুতা = 7/16\""
  },
  {
    "id": "mq41",
    "cat": "tape",
    "qEn": "9/16\" = ?",
    "qBn": "9/16\" = ?",
    "optsEn": [
      "Four and a Half Suta",
      "Two Suta",
      "Three and a Half Suta",
      "Seven Suta"
    ],
    "optsBn": [
      "সাড়ে চার সুতা",
      "দুই সুতা",
      "সাড়ে তিন সুতা",
      "সাত সুতা"
    ],
    "ans": 0,
    "expEn": "1\" (16 Divisions): 9/16\" = Four and a Half Suta",
    "expBn": "১\" (ষোল ভাগ): 9/16\" = সাড়ে চার সুতা"
  },
  {
    "id": "mq42",
    "cat": "tape",
    "qEn": "Four and a Half Suta = ?",
    "qBn": "সাড়ে চার সুতা = ?",
    "optsEn": [
      "15/16\"",
      "1/2\"",
      "9/16\"",
      "1/16\""
    ],
    "optsBn": [
      "15/16\"",
      "1/2\"",
      "9/16\"",
      "1/16\""
    ],
    "ans": 2,
    "expEn": "1\" (16 Divisions): Four and a Half Suta = 9/16\"",
    "expBn": "১\" (ষোল ভাগ): সাড়ে চার সুতা = 9/16\""
  },
  {
    "id": "mq43",
    "cat": "tape",
    "qEn": "11/16\" = ?",
    "qBn": "11/16\" = ?",
    "optsEn": [
      "Five and a Half Suta",
      "Three and a Half Suta",
      "Quarter Suta (Powa Suta)",
      "Half Suta"
    ],
    "optsBn": [
      "সাড়ে পাঁচ সুতা",
      "সাড়ে তিন সুতা",
      "পোয়া সুতা",
      "হাফ সুতা"
    ],
    "ans": 0,
    "expEn": "1\" (16 Divisions): 11/16\" = Five and a Half Suta",
    "expBn": "১\" (ষোল ভাগ): 11/16\" = সাড়ে পাঁচ সুতা"
  },
  {
    "id": "mq44",
    "cat": "tape",
    "qEn": "Five and a Half Suta = ?",
    "qBn": "সাড়ে পাঁচ সুতা = ?",
    "optsEn": [
      "1/2\"",
      "13/16\"",
      "11/16\"",
      "7/8\""
    ],
    "optsBn": [
      "1/2\"",
      "13/16\"",
      "11/16\"",
      "7/8\""
    ],
    "ans": 2,
    "expEn": "1\" (16 Divisions): Five and a Half Suta = 11/16\"",
    "expBn": "১\" (ষোল ভাগ): সাড়ে পাঁচ সুতা = 11/16\""
  },
  {
    "id": "mq45",
    "cat": "tape",
    "qEn": "13/16\" = ?",
    "qBn": "13/16\" = ?",
    "optsEn": [
      "Eight Suta",
      "Four Suta",
      "Six and a Half Suta",
      "Two and a Half Suta"
    ],
    "optsBn": [
      "আট সুতা",
      "চার সুতা",
      "সাড়ে ছয় সুতা",
      "আড়াই সুতা"
    ],
    "ans": 2,
    "expEn": "1\" (16 Divisions): 13/16\" = Six and a Half Suta",
    "expBn": "১\" (ষোল ভাগ): 13/16\" = সাড়ে ছয় সুতা"
  },
  {
    "id": "mq46",
    "cat": "tape",
    "qEn": "Six and a Half Suta = ?",
    "qBn": "সাড়ে ছয় সুতা = ?",
    "optsEn": [
      "3/8\"",
      "13/16\"",
      "1/4\"",
      "9/16\""
    ],
    "optsBn": [
      "3/8\"",
      "13/16\"",
      "1/4\"",
      "9/16\""
    ],
    "ans": 1,
    "expEn": "1\" (16 Divisions): Six and a Half Suta = 13/16\"",
    "expBn": "১\" (ষোল ভাগ): সাড়ে ছয় সুতা = 13/16\""
  },
  {
    "id": "mq47",
    "cat": "tape",
    "qEn": "15/16\" = ?",
    "qBn": "15/16\" = ?",
    "optsEn": [
      "Six Suta",
      "Two Suta",
      "One and a Half Suta",
      "Seven and a Half Suta"
    ],
    "optsBn": [
      "ছয় সুতা",
      "দুই সুতা",
      "দের সুতা",
      "সাড়ে সাত সুতা"
    ],
    "ans": 3,
    "expEn": "1\" (16 Divisions): 15/16\" = Seven and a Half Suta",
    "expBn": "১\" (ষোল ভাগ): 15/16\" = সাড়ে সাত সুতা"
  },
  {
    "id": "mq48",
    "cat": "tape",
    "qEn": "Seven and a Half Suta = ?",
    "qBn": "সাড়ে সাত সুতা = ?",
    "optsEn": [
      "3/16\"",
      "15/16\"",
      "1/32\"",
      "5/8\""
    ],
    "optsBn": [
      "3/16\"",
      "15/16\"",
      "1/32\"",
      "5/8\""
    ],
    "ans": 1,
    "expEn": "1\" (16 Divisions): Seven and a Half Suta = 15/16\"",
    "expBn": "১\" (ষোল ভাগ): সাড়ে সাত সুতা = 15/16\""
  },
  {
    "id": "mq49",
    "cat": "tape",
    "qEn": "1/16\" (Half Suta) = ?",
    "qBn": "1/16\" (হাফ সুতা) = ?",
    "optsEn": [
      "187.5 parts",
      "62.5 parts",
      "750 parts",
      "1000 parts"
    ],
    "optsBn": [
      "১৮৭.৫ ভাগ",
      "৬২.৫ ভাগ",
      "৭৫০ ভাগ",
      "১০০০ ভাগ"
    ],
    "ans": 1,
    "expEn": "1\" (16 Divisions - 1000 Parts): 1/16\" (Half Suta) = 62.5 parts",
    "expBn": "১\" (ষোল ভাগ - ১০০০ ভাগ): 1/16\" (হাফ সুতা) = ৬২.৫ ভাগ"
  },
  {
    "id": "mq50",
    "cat": "tape",
    "qEn": "62.5 parts = ?",
    "qBn": "৬২.৫ ভাগ = ?",
    "optsEn": [
      "One Suta",
      "1/16\" (Half Suta)",
      "Four and a Half Suta",
      "Five Suta"
    ],
    "optsBn": [
      "এক সুতা",
      "1/16\" (হাফ সুতা)",
      "সাড়ে চার সুতা",
      "পাঁচ সুতা"
    ],
    "ans": 1,
    "expEn": "1\" (16 Divisions - 1000 Parts): 62.5 parts = 1/16\" (Half Suta)",
    "expBn": "১\" (ষোল ভাগ - ১০০০ ভাগ): ৬২.৫ ভাগ = 1/16\" (হাফ সুতা)"
  },
  {
    "id": "mq51",
    "cat": "tape",
    "qEn": "3/16\" (One and a Half Suta) = ?",
    "qBn": "3/16\" (দের সুতা) = ?",
    "optsEn": [
      "875 parts",
      "187.5 parts",
      "62.5 parts",
      "500 parts"
    ],
    "optsBn": [
      "৮৭৫ ভাগ",
      "১৮৭.৫ ভাগ",
      "৬২.৫ ভাগ",
      "৫০০ ভাগ"
    ],
    "ans": 1,
    "expEn": "1\" (16 Divisions - 1000 Parts): 3/16\" (One and a Half Suta) = 187.5 parts",
    "expBn": "১\" (ষোল ভাগ - ১০০০ ভাগ): 3/16\" (দের সুতা) = ১৮৭.৫ ভাগ"
  },
  {
    "id": "mq52",
    "cat": "tape",
    "qEn": "187.5 parts = ?",
    "qBn": "১৮৭.৫ ভাগ = ?",
    "optsEn": [
      "One and a Half Suta",
      "Seven and a Half Suta",
      "Half Suta",
      "3/16\" (One and a Half Suta)"
    ],
    "optsBn": [
      "দের সুতা",
      "সাড়ে সাত সুতা",
      "হাফ সুতা",
      "3/16\" (দের সুতা)"
    ],
    "ans": 3,
    "expEn": "1\" (16 Divisions - 1000 Parts): 187.5 parts = 3/16\" (One and a Half Suta)",
    "expBn": "১\" (ষোল ভাগ - ১০০০ ভাগ): ১৮৭.৫ ভাগ = 3/16\" (দের সুতা)"
  },
  {
    "id": "mq53",
    "cat": "tape",
    "qEn": "5/16\" (Two and a Half Suta) = ?",
    "qBn": "5/16\" (আড়াই সুতা) = ?",
    "optsEn": [
      "312.5 parts",
      "625 parts",
      "125 parts",
      "750 parts"
    ],
    "optsBn": [
      "৩১২.৫ ভাগ",
      "৬২৫ ভাগ",
      "১২৫ ভাগ",
      "৭৫০ ভাগ"
    ],
    "ans": 0,
    "expEn": "1\" (16 Divisions - 1000 Parts): 5/16\" (Two and a Half Suta) = 312.5 parts",
    "expBn": "১\" (ষোল ভাগ - ১০০০ ভাগ): 5/16\" (আড়াই সুতা) = ৩১২.৫ ভাগ"
  },
  {
    "id": "mq54",
    "cat": "tape",
    "qEn": "312.5 parts = ?",
    "qBn": "৩১২.৫ ভাগ = ?",
    "optsEn": [
      "5/16\" (Two and a Half Suta)",
      "Two and a Half Suta",
      "Six Suta",
      "Half Suta"
    ],
    "optsBn": [
      "5/16\" (আড়াই সুতা)",
      "আড়াই সুতা",
      "ছয় সুতা",
      "হাফ সুতা"
    ],
    "ans": 0,
    "expEn": "1\" (16 Divisions - 1000 Parts): 312.5 parts = 5/16\" (Two and a Half Suta)",
    "expBn": "১\" (ষোল ভাগ - ১০০০ ভাগ): ৩১২.৫ ভাগ = 5/16\" (আড়াই সুতা)"
  },
  {
    "id": "mq55",
    "cat": "tape",
    "qEn": "7/16\" (Three and a Half Suta) = ?",
    "qBn": "7/16\" (সাড়ে তিন সুতা) = ?",
    "optsEn": [
      "437.5 parts",
      "500 parts",
      "125 parts",
      "750 parts"
    ],
    "optsBn": [
      "৪৩৭.৫ ভাগ",
      "৫০০ ভাগ",
      "১২৫ ভাগ",
      "৭৫০ ভাগ"
    ],
    "ans": 0,
    "expEn": "1\" (16 Divisions - 1000 Parts): 7/16\" (Three and a Half Suta) = 437.5 parts",
    "expBn": "১\" (ষোল ভাগ - ১০০০ ভাগ): 7/16\" (সাড়ে তিন সুতা) = ৪৩৭.৫ ভাগ"
  },
  {
    "id": "mq56",
    "cat": "tape",
    "qEn": "437.5 parts = ?",
    "qBn": "৪৩৭.৫ ভাগ = ?",
    "optsEn": [
      "Six and a Half Suta",
      "Six Suta",
      "7/16\" (Three and a Half Suta)",
      "Four and a Half Suta"
    ],
    "optsBn": [
      "সাড়ে ছয় সুতা",
      "ছয় সুতা",
      "7/16\" (সাড়ে তিন সুতা)",
      "সাড়ে চার সুতা"
    ],
    "ans": 2,
    "expEn": "1\" (16 Divisions - 1000 Parts): 437.5 parts = 7/16\" (Three and a Half Suta)",
    "expBn": "১\" (ষোল ভাগ - ১০০০ ভাগ): ৪৩৭.৫ ভাগ = 7/16\" (সাড়ে তিন সুতা)"
  },
  {
    "id": "mq57",
    "cat": "tape",
    "qEn": "9/16\" (Four and a Half Suta) = ?",
    "qBn": "9/16\" (সাড়ে চার সুতা) = ?",
    "optsEn": [
      "312.5 parts",
      "562.5 parts",
      "1000 parts",
      "62.5 parts"
    ],
    "optsBn": [
      "৩১২.৫ ভাগ",
      "৫৬২.৫ ভাগ",
      "১০০০ ভাগ",
      "৬২.৫ ভাগ"
    ],
    "ans": 1,
    "expEn": "1\" (16 Divisions - 1000 Parts): 9/16\" (Four and a Half Suta) = 562.5 parts",
    "expBn": "১\" (ষোল ভাগ - ১০০০ ভাগ): 9/16\" (সাড়ে চার সুতা) = ৫৬২.৫ ভাগ"
  },
  {
    "id": "mq58",
    "cat": "tape",
    "qEn": "562.5 parts = ?",
    "qBn": "৫৬২.৫ ভাগ = ?",
    "optsEn": [
      "Two and a Half Suta",
      "Four and a Half Suta",
      "Six and a Half Suta",
      "9/16\" (Four and a Half Suta)"
    ],
    "optsBn": [
      "আড়াই সুতা",
      "সাড়ে চার সুতা",
      "সাড়ে ছয় সুতা",
      "9/16\" (সাড়ে চার সুতা)"
    ],
    "ans": 3,
    "expEn": "1\" (16 Divisions - 1000 Parts): 562.5 parts = 9/16\" (Four and a Half Suta)",
    "expBn": "১\" (ষোল ভাগ - ১০০০ ভাগ): ৫৬২.৫ ভাগ = 9/16\" (সাড়ে চার সুতা)"
  },
  {
    "id": "mq59",
    "cat": "tape",
    "qEn": "11/16\" (Five and a Half Suta) = ?",
    "qBn": "11/16\" (সাড়ে পাঁচ সুতা) = ?",
    "optsEn": [
      "250 parts",
      "562.5 parts",
      "62.5 parts",
      "687.5 parts"
    ],
    "optsBn": [
      "২৫০ ভাগ",
      "৫৬২.৫ ভাগ",
      "৬২.৫ ভাগ",
      "৬৮৭.৫ ভাগ"
    ],
    "ans": 3,
    "expEn": "1\" (16 Divisions - 1000 Parts): 11/16\" (Five and a Half Suta) = 687.5 parts",
    "expBn": "১\" (ষোল ভাগ - ১০০০ ভাগ): 11/16\" (সাড়ে পাঁচ সুতা) = ৬৮৭.৫ ভাগ"
  },
  {
    "id": "mq60",
    "cat": "tape",
    "qEn": "687.5 parts = ?",
    "qBn": "৬৮৭.৫ ভাগ = ?",
    "optsEn": [
      "11/16\" (Five and a Half Suta)",
      "One and a Half Suta",
      "One Suta",
      "Half Suta"
    ],
    "optsBn": [
      "11/16\" (সাড়ে পাঁচ সুতা)",
      "দের সুতা",
      "এক সুতা",
      "হাফ সুতা"
    ],
    "ans": 0,
    "expEn": "1\" (16 Divisions - 1000 Parts): 687.5 parts = 11/16\" (Five and a Half Suta)",
    "expBn": "১\" (ষোল ভাগ - ১০০০ ভাগ): ৬৮৭.৫ ভাগ = 11/16\" (সাড়ে পাঁচ সুতা)"
  },
  {
    "id": "mq61",
    "cat": "tape",
    "qEn": "13/16\" (Six and a Half Suta) = ?",
    "qBn": "13/16\" (সাড়ে ছয় সুতা) = ?",
    "optsEn": [
      "812.5 parts",
      "437.5 parts",
      "625 parts",
      "62.5 parts"
    ],
    "optsBn": [
      "৮১২.৫ ভাগ",
      "৪৩৭.৫ ভাগ",
      "৬২৫ ভাগ",
      "৬২.৫ ভাগ"
    ],
    "ans": 0,
    "expEn": "1\" (16 Divisions - 1000 Parts): 13/16\" (Six and a Half Suta) = 812.5 parts",
    "expBn": "১\" (ষোল ভাগ - ১০০০ ভাগ): 13/16\" (সাড়ে ছয় সুতা) = ৮১২.৫ ভাগ"
  },
  {
    "id": "mq62",
    "cat": "tape",
    "qEn": "812.5 parts = ?",
    "qBn": "৮১২.৫ ভাগ = ?",
    "optsEn": [
      "Six Suta",
      "13/16\" (Six and a Half Suta)",
      "Eight Suta",
      "One and a Half Suta"
    ],
    "optsBn": [
      "ছয় সুতা",
      "13/16\" (সাড়ে ছয় সুতা)",
      "আট সুতা",
      "দের সুতা"
    ],
    "ans": 1,
    "expEn": "1\" (16 Divisions - 1000 Parts): 812.5 parts = 13/16\" (Six and a Half Suta)",
    "expBn": "১\" (ষোল ভাগ - ১০০০ ভাগ): ৮১২.৫ ভাগ = 13/16\" (সাড়ে ছয় সুতা)"
  },
  {
    "id": "mq63",
    "cat": "tape",
    "qEn": "15/16\" (Seven and a Half Suta) = ?",
    "qBn": "15/16\" (সাড়ে সাত সুতা) = ?",
    "optsEn": [
      "875 parts",
      "812.5 parts",
      "187.5 parts",
      "937.5 parts"
    ],
    "optsBn": [
      "৮৭৫ ভাগ",
      "৮১২.৫ ভাগ",
      "১৮৭.৫ ভাগ",
      "৯৩৭.৫ ভাগ"
    ],
    "ans": 3,
    "expEn": "1\" (16 Divisions - 1000 Parts): 15/16\" (Seven and a Half Suta) = 937.5 parts",
    "expBn": "১\" (ষোল ভাগ - ১০০০ ভাগ): 15/16\" (সাড়ে সাত সুতা) = ৯৩৭.৫ ভাগ"
  },
  {
    "id": "mq64",
    "cat": "tape",
    "qEn": "937.5 parts = ?",
    "qBn": "৯৩৭.৫ ভাগ = ?",
    "optsEn": [
      "Two Suta",
      "Four Suta",
      "One and a Half Suta",
      "15/16\" (Seven and a Half Suta)"
    ],
    "optsBn": [
      "দুই সুতা",
      "চার সুতা",
      "দের সুতা",
      "15/16\" (সাড়ে সাত সুতা)"
    ],
    "ans": 3,
    "expEn": "1\" (16 Divisions - 1000 Parts): 937.5 parts = 15/16\" (Seven and a Half Suta)",
    "expBn": "১\" (ষোল ভাগ - ১০০০ ভাগ): ৯৩৭.৫ ভাগ = 15/16\" (সাড়ে সাত সুতা)"
  },
  {
    "id": "mq65",
    "cat": "tape",
    "qEn": "1/32\" = ?",
    "qBn": "1/32\" = ?",
    "optsEn": [
      "Eight Suta",
      "Two and a Half Suta",
      "Quarter Suta (Powa Suta)",
      "Three and a Half Suta"
    ],
    "optsBn": [
      "আট সুতা",
      "আড়াই সুতা",
      "পোয়া সুতা",
      "সাড়ে তিন সুতা"
    ],
    "ans": 2,
    "expEn": "1\" (32 Divisions): 1/32\" = Quarter Suta (Powa Suta)",
    "expBn": "১\" (বত্রিশ ভাগ): 1/32\" = পোয়া সুতা"
  },
  {
    "id": "mq66",
    "cat": "tape",
    "qEn": "Quarter Suta (Powa Suta) = ?",
    "qBn": "পোয়া সুতা = ?",
    "optsEn": [
      "1/32\"",
      "1/16\"",
      "3/8\"",
      "9/16\""
    ],
    "optsBn": [
      "1/32\"",
      "1/16\"",
      "3/8\"",
      "9/16\""
    ],
    "ans": 0,
    "expEn": "1\" (32 Divisions): Quarter Suta (Powa Suta) = 1/32\"",
    "expBn": "১\" (বত্রিশ ভাগ): পোয়া সুতা = 1/32\""
  },
  {
    "id": "mq67",
    "cat": "tape",
    "qEn": "1/16\" (32-div table) = ?",
    "qBn": "1/16\" (বত্রিশ ভাগ টেবিল) = ?",
    "optsEn": [
      "One Suta",
      "Seven Suta",
      "Five and a Half Suta",
      "Half Suta"
    ],
    "optsBn": [
      "এক সুতা",
      "সাত সুতা",
      "সাড়ে পাঁচ সুতা",
      "হাফ সুতা"
    ],
    "ans": 3,
    "expEn": "1\" (32 Divisions): 1/16\" (32-div table) = Half Suta",
    "expBn": "১\" (বত্রিশ ভাগ): 1/16\" (বত্রিশ ভাগ টেবিল) = হাফ সুতা"
  },
  {
    "id": "mq68",
    "cat": "tape",
    "qEn": "Half Suta = ?",
    "qBn": "হাফ সুতা = ?",
    "optsEn": [
      "1/16\" (32-div table)",
      "1/4\"",
      "1/32\"",
      "1\""
    ],
    "optsBn": [
      "1/16\" (বত্রিশ ভাগ টেবিল)",
      "1/4\"",
      "1/32\"",
      "1\""
    ],
    "ans": 0,
    "expEn": "1\" (32 Divisions): Half Suta = 1/16\" (32-div table)",
    "expBn": "১\" (বত্রিশ ভাগ): হাফ সুতা = 1/16\" (বত্রিশ ভাগ টেবিল)"
  },
  {
    "id": "mq69",
    "cat": "tape",
    "qEn": "1/8\" (32-div table) = ?",
    "qBn": "1/8\" (বত্রিশ ভাগ টেবিল) = ?",
    "optsEn": [
      "Two Suta",
      "One Suta",
      "Six Suta",
      "Six and a Half Suta"
    ],
    "optsBn": [
      "দুই সুতা",
      "এক সুতা",
      "ছয় সুতা",
      "সাড়ে ছয় সুতা"
    ],
    "ans": 1,
    "expEn": "1\" (32 Divisions): 1/8\" (32-div table) = One Suta",
    "expBn": "১\" (বত্রিশ ভাগ): 1/8\" (বত্রিশ ভাগ টেবিল) = এক সুতা"
  },
  {
    "id": "mq70",
    "cat": "tape",
    "qEn": "One Suta = ?",
    "qBn": "এক সুতা = ?",
    "optsEn": [
      "1/8\" (32-div table)",
      "3/4\"",
      "3/8\"",
      "1/2\""
    ],
    "optsBn": [
      "1/8\" (বত্রিশ ভাগ টেবিল)",
      "3/4\"",
      "3/8\"",
      "1/2\""
    ],
    "ans": 0,
    "expEn": "1\" (32 Divisions): One Suta = 1/8\" (32-div table)",
    "expBn": "১\" (বত্রিশ ভাগ): এক সুতা = 1/8\" (বত্রিশ ভাগ টেবিল)"
  },
  {
    "id": "mq71",
    "cat": "tape",
    "qEn": "3/16\" (32-div table) = ?",
    "qBn": "3/16\" (বত্রিশ ভাগ টেবিল) = ?",
    "optsEn": [
      "Two Suta",
      "Five Suta",
      "One and a Half Suta",
      "One Suta"
    ],
    "optsBn": [
      "দুই সুতা",
      "পাঁচ সুতা",
      "দেড় সুতা",
      "এক সুতা"
    ],
    "ans": 2,
    "expEn": "1\" (32 Divisions): 3/16\" (32-div table) = One and a Half Suta",
    "expBn": "১\" (বত্রিশ ভাগ): 3/16\" (বত্রিশ ভাগ টেবিল) = দেড় সুতা"
  },
  {
    "id": "mq72",
    "cat": "tape",
    "qEn": "One and a Half Suta = ?",
    "qBn": "দেড় সুতা = ?",
    "optsEn": [
      "1/32\"",
      "3/8\"",
      "3/16\" (32-div table)",
      "7/8\""
    ],
    "optsBn": [
      "1/32\"",
      "3/8\"",
      "3/16\" (বত্রিশ ভাগ টেবিল)",
      "7/8\""
    ],
    "ans": 2,
    "expEn": "1\" (32 Divisions): One and a Half Suta = 3/16\" (32-div table)",
    "expBn": "১\" (বত্রিশ ভাগ): দেড় সুতা = 3/16\" (বত্রিশ ভাগ টেবিল)"
  },
  {
    "id": "mq73",
    "cat": "tape",
    "qEn": "5/16\" (32-div table) = ?",
    "qBn": "5/16\" (বত্রিশ ভাগ টেবিল) = ?",
    "optsEn": [
      "One Suta",
      "Three Suta",
      "Two and a Half Suta",
      "Two Suta"
    ],
    "optsBn": [
      "এক সুতা",
      "তিন সুতা",
      "আড়াই সুতা",
      "দুই সুতা"
    ],
    "ans": 2,
    "expEn": "1\" (32 Divisions): 5/16\" (32-div table) = Two and a Half Suta",
    "expBn": "১\" (বত্রিশ ভাগ): 5/16\" (বত্রিশ ভাগ টেবিল) = আড়াই সুতা"
  },
  {
    "id": "mq74",
    "cat": "tape",
    "qEn": "Two and a Half Suta = ?",
    "qBn": "আড়াই সুতা = ?",
    "optsEn": [
      "1/32\"",
      "5/16\" (32-div table)",
      "3/16\"",
      "9/16\""
    ],
    "optsBn": [
      "1/32\"",
      "5/16\" (বত্রিশ ভাগ টেবিল)",
      "3/16\"",
      "9/16\""
    ],
    "ans": 1,
    "expEn": "1\" (32 Divisions): Two and a Half Suta = 5/16\" (32-div table)",
    "expBn": "১\" (বত্রিশ ভাগ): আড়াই সুতা = 5/16\" (বত্রিশ ভাগ টেবিল)"
  },
  {
    "id": "mq75",
    "cat": "tape",
    "qEn": "1 Inch = ?",
    "qBn": "১ ইঞ্চি = ?",
    "optsEn": [
      "3 MM Millimeter (Approx.)",
      "2.54 CM (Centimeter)",
      "1/8 Inch",
      "39.37 Inches"
    ],
    "optsBn": [
      "৩ MM মিলিমিটার (প্রায়)",
      "২.৫৪ CM (সেন্টিমিটার)",
      "১/৮ ইঞ্চি",
      "৩৯.৩৭ ইঞ্চি"
    ],
    "ans": 1,
    "expEn": "Other Units: 1 Inch = 2.54 CM (Centimeter)",
    "expBn": "অন্যান্য একক: ১ ইঞ্চি = ২.৫৪ CM (সেন্টিমিটার)"
  },
  {
    "id": "mq76",
    "cat": "tape",
    "qEn": "2.54 CM (Centimeter) = ?",
    "qBn": "২.৫৪ CM (সেন্টিমিটার) = ?",
    "optsEn": [
      "1 Inch",
      "12 Inches",
      "25.4 MM (Millimeter)",
      "1 CM (Centimeter)"
    ],
    "optsBn": [
      "১ ইঞ্চি",
      "১২ ইঞ্চি",
      "২৫.৪ MM (মিলিমিটার)",
      "১ CM (সেন্টিমিটার)"
    ],
    "ans": 0,
    "expEn": "Other Units: 2.54 CM (Centimeter) = 1 Inch",
    "expBn": "অন্যান্য একক: ২.৫৪ CM (সেন্টিমিটার) = ১ ইঞ্চি"
  },
  {
    "id": "mq77",
    "cat": "tape",
    "qEn": "1 Inch = ?",
    "qBn": "১ ইঞ্চি = ?",
    "optsEn": [
      "2.54 CM (Centimeter)",
      "100 CM (Centimeter)",
      "25.4 MM (Millimeter)",
      "36 Inches"
    ],
    "optsBn": [
      "২.৫৪ CM (সেন্টিমিটার)",
      "১০০ CM (সেন্টিমিটার)",
      "২৫.৪ MM (মিলিমিটার)",
      "৩৬ ইঞ্চি"
    ],
    "ans": 2,
    "expEn": "Other Units: 1 Inch = 25.4 MM (Millimeter)",
    "expBn": "অন্যান্য একক: ১ ইঞ্চি = ২৫.৪ MM (মিলিমিটার)"
  },
  {
    "id": "mq78",
    "cat": "tape",
    "qEn": "25.4 MM (Millimeter) = ?",
    "qBn": "২৫.৪ MM (মিলিমিটার) = ?",
    "optsEn": [
      "1/8 Inch",
      "3 Feet",
      "1 Inch",
      "1 Meter"
    ],
    "optsBn": [
      "১/৮ ইঞ্চি",
      "৩ ফুট",
      "১ ইঞ্চি",
      "১ মিটার"
    ],
    "ans": 2,
    "expEn": "Other Units: 25.4 MM (Millimeter) = 1 Inch",
    "expBn": "অন্যান্য একক: ২৫.৪ MM (মিলিমিটার) = ১ ইঞ্চি"
  },
  {
    "id": "mq79",
    "cat": "tape",
    "qEn": "12 Inches = ?",
    "qBn": "১২ ইঞ্চি = ?",
    "optsEn": [
      "1 CM (Centimeter)",
      "3 Feet",
      "100 CM (Centimeter)",
      "1 Foot"
    ],
    "optsBn": [
      "১ CM (সেন্টিমিটার)",
      "৩ ফুট",
      "১০০ CM (সেন্টিমিটার)",
      "১ ফুট"
    ],
    "ans": 3,
    "expEn": "Other Units: 12 Inches = 1 Foot",
    "expBn": "অন্যান্য একক: ১২ ইঞ্চি = ১ ফুট"
  },
  {
    "id": "mq80",
    "cat": "tape",
    "qEn": "1 Foot = ?",
    "qBn": "১ ফুট = ?",
    "optsEn": [
      "91.88 CM (Centimeter)",
      "12 Inches",
      "1 Yard",
      "39.37 Inches"
    ],
    "optsBn": [
      "৯১.৮৮ CM (সেন্টিমিটার)",
      "১২ ইঞ্চি",
      "১ গজ",
      "৩৯.৩৭ ইঞ্চি"
    ],
    "ans": 1,
    "expEn": "Other Units: 1 Foot = 12 Inches",
    "expBn": "অন্যান্য একক: ১ ফুট = ১২ ইঞ্চি"
  },
  {
    "id": "mq81",
    "cat": "tape",
    "qEn": "3 Feet = ?",
    "qBn": "৩ ফুট = ?",
    "optsEn": [
      "3 MM Millimeter (Approx.)",
      "36 Inches",
      "1 Yard",
      "12 Inches"
    ],
    "optsBn": [
      "৩ MM মিলিমিটার (প্রায়)",
      "৩৬ ইঞ্চি",
      "১ গজ",
      "১২ ইঞ্চি"
    ],
    "ans": 2,
    "expEn": "Other Units: 3 Feet = 1 Yard",
    "expBn": "অন্যান্য একক: ৩ ফুট = ১ গজ"
  },
  {
    "id": "mq82",
    "cat": "tape",
    "qEn": "1 Yard = ?",
    "qBn": "১ গজ = ?",
    "optsEn": [
      "25.4 MM (Millimeter)",
      "3 MM Millimeter (Approx.)",
      "1/8 Inch",
      "3 Feet"
    ],
    "optsBn": [
      "২৫.৪ MM (মিলিমিটার)",
      "৩ MM মিলিমিটার (প্রায়)",
      "১/৮ ইঞ্চি",
      "৩ ফুট"
    ],
    "ans": 3,
    "expEn": "Other Units: 1 Yard = 3 Feet",
    "expBn": "অন্যান্য একক: ১ গজ = ৩ ফুট"
  },
  {
    "id": "mq83",
    "cat": "tape",
    "qEn": "36 Inches = ?",
    "qBn": "৩৬ ইঞ্চি = ?",
    "optsEn": [
      "1 Foot",
      "1 Yard",
      "3 Feet",
      "36 Inches"
    ],
    "optsBn": [
      "১ ফুট",
      "১ গজ",
      "৩ ফুট",
      "৩৬ ইঞ্চি"
    ],
    "ans": 1,
    "expEn": "Other Units: 36 Inches = 1 Yard",
    "expBn": "অন্যান্য একক: ৩৬ ইঞ্চি = ১ গজ"
  },
  {
    "id": "mq84",
    "cat": "tape",
    "qEn": "1 Yard = ?",
    "qBn": "১ গজ = ?",
    "optsEn": [
      "12 Inches",
      "25.4 MM (Millimeter)",
      "36 Inches",
      "1 Yard"
    ],
    "optsBn": [
      "১২ ইঞ্চি",
      "২৫.৪ MM (মিলিমিটার)",
      "৩৬ ইঞ্চি",
      "১ গজ"
    ],
    "ans": 2,
    "expEn": "Other Units: 1 Yard = 36 Inches",
    "expBn": "অন্যান্য একক: ১ গজ = ৩৬ ইঞ্চি"
  },
  {
    "id": "mq85",
    "cat": "tape",
    "qEn": "39.37 Inches = ?",
    "qBn": "৩৯.৩৭ ইঞ্চি = ?",
    "optsEn": [
      "1 Yard",
      "1 Meter",
      "10 MM (Millimeter)",
      "3 Feet"
    ],
    "optsBn": [
      "১ গজ",
      "১ মিটার",
      "১০ MM (মিলিমিটার)",
      "৩ ফুট"
    ],
    "ans": 1,
    "expEn": "Other Units: 39.37 Inches = 1 Meter",
    "expBn": "অন্যান্য একক: ৩৯.৩৭ ইঞ্চি = ১ মিটার"
  },
  {
    "id": "mq86",
    "cat": "tape",
    "qEn": "1 Meter = ?",
    "qBn": "১ মিটার = ?",
    "optsEn": [
      "36 Inches",
      "1 Inch",
      "1 Meter",
      "39.37 Inches"
    ],
    "optsBn": [
      "৩৬ ইঞ্চি",
      "১ ইঞ্চি",
      "১ মিটার",
      "৩৯.৩৭ ইঞ্চি"
    ],
    "ans": 3,
    "expEn": "Other Units: 1 Meter = 39.37 Inches",
    "expBn": "অন্যান্য একক: ১ মিটার = ৩৯.৩৭ ইঞ্চি"
  },
  {
    "id": "mq87",
    "cat": "tape",
    "qEn": "1/8 Inch = ?",
    "qBn": "১/৮ ইঞ্চি = ?",
    "optsEn": [
      "3 MM Millimeter (Approx.)",
      "1 Inch",
      "36 Inches",
      "1 CM (Centimeter)"
    ],
    "optsBn": [
      "৩ MM মিলিমিটার (প্রায়)",
      "১ ইঞ্চি",
      "৩৬ ইঞ্চি",
      "১ CM (সেন্টিমিটার)"
    ],
    "ans": 0,
    "expEn": "Other Units: 1/8 Inch = 3 MM Millimeter (Approx.)",
    "expBn": "অন্যান্য একক: ১/৮ ইঞ্চি = ৩ MM মিলিমিটার (প্রায়)"
  },
  {
    "id": "mq88",
    "cat": "tape",
    "qEn": "3 MM Millimeter (Approx.) = ?",
    "qBn": "৩ MM মিলিমিটার (প্রায়) = ?",
    "optsEn": [
      "100 CM (Centimeter)",
      "1 Inch",
      "25.4 MM (Millimeter)",
      "1/8 Inch"
    ],
    "optsBn": [
      "১০০ CM (সেন্টিমিটার)",
      "১ ইঞ্চি",
      "২৫.৪ MM (মিলিমিটার)",
      "১/৮ ইঞ্চি"
    ],
    "ans": 3,
    "expEn": "Other Units: 3 MM Millimeter (Approx.) = 1/8 Inch",
    "expBn": "অন্যান্য একক: ৩ MM মিলিমিটার (প্রায়) = ১/৮ ইঞ্চি"
  },
  {
    "id": "mq89",
    "cat": "tape",
    "qEn": "10 MM (Millimeter) = ?",
    "qBn": "১০ MM (মিলিমিটার) = ?",
    "optsEn": [
      "91.88 CM (Centimeter)",
      "10 MM (Millimeter)",
      "1 CM (Centimeter)",
      "3 Feet"
    ],
    "optsBn": [
      "৯১.৮৮ CM (সেন্টিমিটার)",
      "১০ MM (মিলিমিটার)",
      "১ CM (সেন্টিমিটার)",
      "৩ ফুট"
    ],
    "ans": 2,
    "expEn": "Other Units: 10 MM (Millimeter) = 1 CM (Centimeter)",
    "expBn": "অন্যান্য একক: ১০ MM (মিলিমিটার) = ১ CM (সেন্টিমিটার)"
  },
  {
    "id": "mq90",
    "cat": "tape",
    "qEn": "1 CM (Centimeter) = ?",
    "qBn": "১ CM (সেন্টিমিটার) = ?",
    "optsEn": [
      "10 MM (Millimeter)",
      "1 Inch",
      "1 Yard",
      "1 Meter"
    ],
    "optsBn": [
      "১০ MM (মিলিমিটার)",
      "১ ইঞ্চি",
      "১ গজ",
      "১ মিটার"
    ],
    "ans": 0,
    "expEn": "Other Units: 1 CM (Centimeter) = 10 MM (Millimeter)",
    "expBn": "অন্যান্য একক: ১ CM (সেন্টিমিটার) = ১০ MM (মিলিমিটার)"
  },
  {
    "id": "mq91",
    "cat": "tape",
    "qEn": "100 CM (Centimeter) = ?",
    "qBn": "১০০ CM (সেন্টিমিটার) = ?",
    "optsEn": [
      "36 Inches",
      "1 Meter",
      "12 Inches",
      "1 Yard"
    ],
    "optsBn": [
      "৩৬ ইঞ্চি",
      "১ মিটার",
      "১২ ইঞ্চি",
      "১ গজ"
    ],
    "ans": 1,
    "expEn": "Other Units: 100 CM (Centimeter) = 1 Meter",
    "expBn": "অন্যান্য একক: ১০০ CM (সেন্টিমিটার) = ১ মিটার"
  },
  {
    "id": "mq92",
    "cat": "tape",
    "qEn": "1 Meter = ?",
    "qBn": "১ মিটার = ?",
    "optsEn": [
      "100 CM (Centimeter)",
      "36 Inches",
      "1 Inch",
      "1 CM (Centimeter)"
    ],
    "optsBn": [
      "১০০ CM (সেন্টিমিটার)",
      "৩৬ ইঞ্চি",
      "১ ইঞ্চি",
      "১ CM (সেন্টিমিটার)"
    ],
    "ans": 0,
    "expEn": "Other Units: 1 Meter = 100 CM (Centimeter)",
    "expBn": "অন্যান্য একক: ১ মিটার = ১০০ CM (সেন্টিমিটার)"
  },
  {
    "id": "mq93",
    "cat": "tape",
    "qEn": "91.88 CM (Centimeter) = ?",
    "qBn": "৯১.৮৮ CM (সেন্টিমিটার) = ?",
    "optsEn": [
      "1 Yard",
      "12 Inches",
      "1 Meter",
      "1 Foot"
    ],
    "optsBn": [
      "১ গজ",
      "১২ ইঞ্চি",
      "১ মিটার",
      "১ ফুট"
    ],
    "ans": 0,
    "expEn": "Other Units: 91.88 CM (Centimeter) = 1 Yard",
    "expBn": "অন্যান্য একক: ৯১.৮৮ CM (সেন্টিমিটার) = ১ গজ"
  },
  {
    "id": "mq94",
    "cat": "tape",
    "qEn": "1 Yard = ?",
    "qBn": "১ গজ = ?",
    "optsEn": [
      "91.88 CM (Centimeter)",
      "25.4 MM (Millimeter)",
      "36 Inches",
      "1 Inch"
    ],
    "optsBn": [
      "৯১.৮৮ CM (সেন্টিমিটার)",
      "২৫.৪ MM (মিলিমিটার)",
      "৩৬ ইঞ্চি",
      "১ ইঞ্চি"
    ],
    "ans": 0,
    "expEn": "Other Units: 1 Yard = 91.88 CM (Centimeter)",
    "expBn": "অন্যান্য একক: ১ গজ = ৯১.৮৮ CM (সেন্টিমিটার)"
  }
];
