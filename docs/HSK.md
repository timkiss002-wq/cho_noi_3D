# Chuẩn từ vựng HSK của Chợ Nói

## Quyết định

Game dùng **HSK 3.0** (国际中文教育中文水平等级标准, GF0025-2021, Bộ Giáo dục Trung Quốc ban hành 2021, áp dụng từ 01/07/2021), cấp 1–6. Cấp 7–9 chưa dùng.

Lý do: đây là chuẩn hiện hành, kỳ thi HSK đang chuyển dần sang chuẩn này, và người học mới (≤ HSK 3) nên học theo danh sách mới.

## Nguồn dữ liệu

- `src/data/hsk/hsk-levels.json` được tạo từ `complete.min.json` của [drkameleon/complete-hsk-vocabulary](https://github.com/drkameleon/complete-hsk-vocabulary) (giấy phép MIT, bản sao giấy phép: `src/data/hsk/LICENSE-complete-hsk-vocabulary.txt`). Tải ngày 2026-12-12.
- Kho đó lấy danh sách HSK 3.0 từ [elkmovie/hsk30](https://github.com/elkmovie/hsk30) (chép từ văn bản chuẩn) và HSK 2.0 từ [clem109/hsk-vocabulary](https://github.com/clem109/hsk-vocabulary).
- Chỉ lấy nhãn `new-1` … `new-6` (HSK 3.0) làm cấp chính. Nhãn `old-1` … `old-6` (HSK 2.0) giữ ở trường `hsk2` để tham khảo, **không trộn** vào cấp chính.
- Số từ theo danh sách nguồn: cấp 1: 506, cấp 2: 750, cấp 3: 953, cấp 4: 972, cấp 5: 1059, cấp 6: 1123 (văn bản chuẩn ghi 500/772/973/1000/1071/1140 theo cách đếm cộng dồn; chênh lệch do từ đa nghĩa, từ xuất hiện ở hai cấp).

## Quy tắc trong game

- Mỗi từ trong `src/data/vocab.json` có `hsk` (HSK 3.0, hoặc `null` nếu không có trong cấp 1–6) và `hsk2`.
- Không tự gán cấp: kiểm thử `src/language/language.test.ts` so `hsk`/`hsk2` với danh sách nguồn, so pinyin với pinyin-pro, và yêu cầu câu ví dụ chứa đúng từ đó.
- Từ riêng của game không có trong HSK 3.0 cấp 1–6 (ví dụ **老虎** chỉ có ở HSK 2.0 cấp 4, **牙齿**, **村子**) hiện nhãn "ngoài HSK 1–6".
- Từ mới phải được giới thiệu (`introduced`, tức đã có trong sổ từ của người chơi) trước khi nhiệm vụ đòi người chơi nói từ đó (`unintroduced()` trong `src/language/vocab.ts`).
