# Nguồn dữ liệu trong thư mục này

`words.json` và `meta.json` được tạo bằng `scripts/import-hsk2.mjs`.

- **Danh sách từ HSK 2.0, pinyin, từ loại, nghĩa tiếng Anh**: [drkameleon/complete-hsk-vocabulary](https://github.com/drkameleon/complete-hsk-vocabulary), giấy phép MIT (xem `../hsk/LICENSE-complete-hsk-vocabulary.txt`). Nghĩa tiếng Anh gốc từ CC-CEDICT (CC BY-SA 4.0).
- **Đối chiếu số dòng mỗi cấp**: [clem109/hsk-vocabulary](https://github.com/clem109/hsk-vocabulary). Chỉ dùng để kiểm tra và bù 2 từ HSK 5 (称, 志愿者) mà nguồn chính thiếu nhãn cấp.
- **Nghĩa tiếng Việt (`viSrc: "cvdict"`)**: [CVDICT](https://github.com/ph0ngp/CVDICT) của Phong Phan, giấy phép [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). CVDICT dịch máy từ CC-CEDICT rồi tác giả rà lại một phần, nên game ghi rõ "nghĩa tham khảo, chưa duyệt". Trường `vi` trong `words.json` là tác phẩm phái sinh, phát hành lại theo CC BY-SA 4.0.
- **Nghĩa tiếng Việt (`viSrc: "game"`)**: viết tay trong `src/data/vocab.json` của Chợ Nói.
- **Nghĩa tiếng Việt (`viSrc: "reviewed"`)**: duyệt tay trong `vi-overrides.json`. Script lọc bỏ nghĩa thô tục, tiếng lóng, phương ngữ và cách đọc chỉ mang nghĩa thô tục (ví dụ 鸟 diǎo); test chặn các từ khóa thô tục quay lại.
