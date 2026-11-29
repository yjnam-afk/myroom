import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        // 크리스마스 꾸밈(2026-11-29 "전체 디자인을 크리스마스 분위기로") — brand = 전나무 초록. 600/700은 흰 글씨 대비(AA) 확보.
        // 빨강·금색은 꾸밈(전구 줄·지팡이 사탕 줄·떠 있는 단추)에만 쓴다 — 빨강은 「상」 배지·경고 색이라 본문 강조색으로 쓰지 않는다.
        // 되돌리려면 아래를 예전 블루로: 50 #eff6ff 100 #dbeafe 200 #bfdbfe 300 #93c5fd 400 #60a5fa 500 #3b82f6 600 #2563eb 700 #1d4ed8 800 #1e40af 900 #1e3a8a
        brand: {
          50: "#f0f9f2",
          100: "#dbf0e0",
          200: "#b9e1c4",
          300: "#8ccca0",
          400: "#58b077",
          500: "#2f9458",
          600: "#1f7a45",
          700: "#19613a",
          800: "#174e31",
          900: "#133f29",
        },
      },
    },
  },
  plugins: [],
};

export default config;
