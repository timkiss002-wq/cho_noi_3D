# Chuẩn từ vựng HSK của Chợ Nói

## Quyết định (cập nhật 2026-12-13)

Theo yêu cầu "Vocabulary-first & HSK 2.0 curriculum", game dùng **HSK 2.0** (汉语水平考试 bản 2012/2013, cấp 1–6, 150/150/300/600/1300/2500 dòng từ mới) làm **chuẩn chính**. HSK 3.0 (2021) chỉ giữ ở trường `hsk30` để tham khảo, không trộn vào cấp chính.

## Dữ liệu HSK 2.0 đã nhập

- `src/data/hsk2/words.json` (tạo bằng `scripts/import-hsk2.mjs`, nguồn ghi trong `src/data/hsk2/NOTICE.md`): 4.993 từ, mỗi từ có pinyin có dấu, từ loại, nghĩa Anh, nghĩa Việt (98%; nghĩa trong vocab.json ưu tiên, còn lại từ CVDICT, ghi rõ là nghĩa tham khảo).
- Đơn vị học là **từ** (chữ giản thể). Từ đa âm/đa loại (长, 得, 还, 只, 等, 对, 过) là một từ nhưng chiếm nhiều dòng trong danh sách chính thức.
- Từ **mới** của mỗi cấp = cấp thấp nhất từ xuất hiện; từ lặp lại ở cấp cao hơn không tính là từ mới.

| Cấp | Từ mới | Dòng | Chuẩn | Lệch |
|---|---|---|---|---|
| 1 | 150 | 150 | 150 | 0 |
| 2 | 147 | 150 | 150 | 0 |
| 3 | 298 | 299 | 300 | thiếu 1 |
| 4 | 598 | 601 | 600 | dư 1 |
| 5 | 1300 | 1300 | 1300 | 0 |
| 6 | 2500 | 2500 | 2500 | 0 |

**Chưa khẳng định phủ đủ toàn bộ HSK 2.0**: HSK 3 thiếu 1 dòng và HSK 4 dư 1 dòng so với chuẩn (có thể là một từ bị xếp nhầm cấp trong cả hai nguồn). Cần đối chiếu với văn bản 汉办 gốc. Định dạng nhập bổ sung: thêm mục vào `words.json` qua script (trường `zh, py[], lv, rows, pos[], en, vi, viSrc`) rồi chạy test `src/curriculum/curriculum.test.ts`.

## Kiểm định

`validateDatabase()` + test: không trùng từ, toàn chữ Hán, cấp 1–6, có pinyin có dấu (trừ trợ từ khinh thanh), cấp lặp lại cao hơn cấp mới, nghĩa Việt có nguồn; số dòng khớp danh sách đối chiếu; cấp khớp danh sách HSK 2.0 cũ trong `hsk-levels.json`; từ mới không trùng giữa các cấp.

## Nguồn HSK 3.0 (tham khảo)


- `src/data/hsk/hsk-levels.json` được tạo từ `complete.min.json` của [drkameleon/complete-hsk-vocabulary](https://github.com/drkameleon/complete-hsk-vocabulary) (giấy phép MIT, bản sao giấy phép: `src/data/hsk/LICENSE-complete-hsk-vocabulary.txt`). Tải ngày 2026-12-12.
- Kho đó lấy danh sách HSK 3.0 từ [elkmovie/hsk30](https://github.com/elkmovie/hsk30) (chép từ văn bản chuẩn) và HSK 2.0 từ [clem109/hsk-vocabulary](https://github.com/clem109/hsk-vocabulary).
- Chỉ lấy nhãn `new-1` … `new-6` (HSK 3.0) làm cấp chính. Nhãn `old-1` … `old-6` (HSK 2.0) giữ ở trường `hsk2` để tham khảo, **không trộn** vào cấp chính.
- Số từ theo danh sách nguồn: cấp 1: 506, cấp 2: 750, cấp 3: 953, cấp 4: 972, cấp 5: 1059, cấp 6: 1123 (văn bản chuẩn ghi 500/772/973/1000/1071/1140 theo cách đếm cộng dồn; chênh lệch do từ đa nghĩa, từ xuất hiện ở hai cấp).

## Quy tắc trong game

- Mỗi từ trong `src/data/vocab.json` có `hsk` (HSK 2.0, hoặc `null` = từ riêng của game) và `hsk30` (tham khảo).
- Không tự gán cấp: kiểm thử `src/language/language.test.ts` so `hsk`/`hsk30` với danh sách nguồn, so pinyin với pinyin-pro, và yêu cầu câu ví dụ chứa đúng từ đó.
- Từ không có trong HSK 2.0 (ví dụ **牙齿**, **村子**, **蓝色**) hiện nhãn "từ riêng của game", không bao giờ bị gán cấp HSK.

## Trạng thái học và lên cấp (src/curriculum)

- Mỗi từ có trạng thái LOCKED → INTRODUCED → LEARNING → PRACTICING → MASTERED, và NEEDS_REVIEW khi sai lúc đã thuộc hoặc quá hạn ôn lâu. Mở bài chỉ là INTRODUCED.
- Thuộc (MASTERED) = đúng ở ≥ 3 kiểu bài khác nhau, ≥ 3 lần liên tiếp, tỉ lệ đúng ≥ 75% (`MASTERY` chỉnh được).
- Cấp HSK của người chơi = số bài thi lên cấp đã đậu, tách khỏi cấp nhân vật. Thi cấp N chỉ khi: đã giới thiệu mọi từ mới cấp N, thuộc đủ (mặc định 100%), không còn từ cần ôn; đậu khi ≥ 80%. Logic nằm ở `submitExam`, không phụ thuộc giao diện.
- Câu ví dụ chỉ hiện khi mọi từ khác trong câu người chơi đã học (`unknownWords`, tách từ khớp dài nhất, không dùng LLM).
- Lưu tiến độ: localStorage `cho-noi.learning`. Lần đầu, các từ trong sổ từ cũ chuyển thành INTRODUCED.
- Từ mới phải được giới thiệu (`introduced`, tức đã có trong sổ từ của người chơi) trước khi nhiệm vụ đòi người chơi nói từ đó (`unintroduced()` trong `src/language/vocab.ts`).
