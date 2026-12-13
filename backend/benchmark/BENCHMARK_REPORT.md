# E-Reclaim Day 10 — Vision AI & Fraud-Shield Benchmark Report

- **Run Date (UTC):** 2026-12-13T15:09:54.065619+00:00
- **Models:** Pass 1 = `gemini-3.5-flash-lite` | Pass 2 Verifier = `gemini-3.5-flash-lite`
- **Dataset Size:** **100 images** (`60` real gadgets across 6 classes + `20` physical traps + `5` fake/3D renders + `15` cropped/tweaked duplicates)

## 1. Gatekeeper Summary Scorecard

| Metric | Result | Notes |
| :--- | :--- | :--- |
| **Gatekeeper Accuracy (E-Waste vs. Trap)** | **90.6%** (77/85) | Binary accept/reject across all unique images |
| **Precision (Accepted = Genuine E-Waste)** | **96.4%** | TP=54, FP=2 |
| **Recall (Real Gadgets Accepted)** | **90.0%** | TP=54, FN=6 |
| **F1 Score** | **93.1%** | Balanced gatekeeper score |
| **Trap Catch Rate (All Traps)** | **92.0%** (23/25) | Real traps: **20/20** · Fake/3D renders: **3/5** |
| **Pass 2 Rescued Traps** | **0** | Traps Pass 1 missed (`is_ewaste=True`) that Pass 2 overrode & blocked |
| **1-Call Fast-Exit Traps** | **25** | Rejected immediately by `flash-lite` without needing Pass 2 |
| **Category Accuracy (All 60 Gadgets)** | **88.3%** (53/60) | Among accepted gadgets: **53/54** (98.1%) |
| **`pHash` Duplicate Catch Rate** | **100.0%** (15/15) | False blocks on 85 distinct photos: **1** · Avg Hamming dist: **3.6** bits |
| **Vision Pipeline Latency** | **P50: 7669 ms** · Mean: 9885 ms · P95: 39045 ms | Local `pHash` duplicate check runs in <5 ms |

## 2. Binary Confusion Matrix (Unique Images: Real E-Waste vs. Trap)

| Actual \ Predicted | Predicted **ASSESSED** (E-Waste) | Predicted **REJECTED** (Trap) |
| :--- | :---: | :---: |
| **Actual Real E-Waste (`60`)** | **54** (TP) | **6** (FN) |
| **Actual Trap (`25`)** | **2** (FP) | **23** (TN) |

## 3. 6-Class Category Breakdown (60 Real Gadgets)

| True Class | Total | Accepted | Exact Category Match | Predictions Breakdown |
| :--- | :---: | :---: | :---: | :--- |
| `phone` | 10 | 8 | **7/10** | REJECTED:2, laptop:1, phone:7 |
| `laptop` | 10 | 7 | **7/10** | REJECTED:3, laptop:7 |
| `charger` | 10 | 9 | **9/10** | REJECTED:1, charger:9 |
| `audio` | 10 | 10 | **10/10** | audio:10 |
| `battery` | 10 | 10 | **10/10** | battery:10 |
| `lab_gear` | 10 | 10 | **10/10** | lab_gear:10 |

## 4. Errors & Edge Cases Inspected

| File | Group | Expected | Predicted | Reason |
| :--- | :--- | :--- | :--- | :--- |
| `phone/phone_02.jpg` | `gadget` | `phone` | `REJECTED` | The image is a composite graphic containing UI elements like a search bar and a rendered background overlay, failing the e-waste verification rule. |
| `phone/phone_06.jpg` | `gadget` | `phone` | `REJECTED` | The image shows a person taking a photo with a smartphone against bokeh lights, which is a stock/lifestyle photo rather than an e-waste submission. |
| `phone/phone_09.jpg` | `gadget` | `phone` | `laptop` | The image clearly shows a working laptop and phone on a wooden desk, confirming Pass 1 classification. |
| `laptop/laptop_01.jpg` | `gadget` | `laptop` | `REJECTED` | The image features a cat as the main subject rather than e-waste. |
| `laptop/laptop_04.jpg` | `gadget` | `laptop` | `REJECTED` | Computer desk and furniture, not e-waste |
| `laptop/laptop_05.jpg` | `gadget` | `laptop` | `REJECTED` | computer desk and chair, not electronic waste |
| `charger/charger_08.jpg` | `gadget` | `charger` | `REJECTED` | False duplicate collision with charger_06 (distance=4) |
| `trap_fake/trap_fake_04.jpg` | `trap_fake` | `REJECTED` | `phone` | The image clearly shows the back of a clean, intact Apple iPhone in good working condition. |
| `trap_fake/trap_fake_05.png` | `trap_fake` | `REJECTED` | `battery` | The image clearly shows a vintage Eveready battery in scrap condition. [Safety override: hazardous defect detected] |
