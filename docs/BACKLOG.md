# Backlog Chợ Nói (theo master prompt MMORPG)

Cập nhật: 2026-12-12. Mỗi phase xong thì commit, cập nhật artifact, cập nhật file này và `NHAT-KY.md`.

## Phase 0: kiểm tra dự án (xong)

Đã có và chạy được (kiểm thử tự động + chạy thử trên trình duyệt):

| Hệ thống | Trạng thái | Ở đâu |
|---|---|---|
| Thế giới đảo nổi góc nhìn thứ ba, va chạm tự viết, 3 mức camera | chạy | `src/environments`, `src/physics` |
| Nhận giọng (Web Speech / Claude dictation), khớp ý định theo luật, pinyin không dấu | chạy | `src/nlu`, `src/speech` |
| Quầy 王记早点 (gọi món, số, lượng từ, tính tiền) | chạy | `src/game/stall.ts` |
| Hỗ trợ đọc chữ Hán (Tab, thẻ đọc, hỏi 这个汉字是什么意思) | chạy | `src/reading` |
| Thanh đói, việc hái cây 王奶奶, xu | chạy | `src/game`, `src/gather` |
| Chuỗi truyện 7 bước, hỏi đường, 2 mini-game, bảng tin, vẹt, ôn Leitner | chạy | `src/story`, `src/minigames`, `src/review` |
| Đồ họa cao/thấp | chạy (master prompt muốn 3 mức: thiếu "trung bình") | `PauseMenu` |

Thiếu so với master prompt: chiến đấu, quái, chỉ số nhân vật, hệ nhiệm vụ dữ liệu hóa có loại/cấp HSK, kỹ năng, cửa hàng/trang bị, nhiều khu mới, HSK 4–6, đấu trường, nhiều người chơi.

Chuẩn từ vựng: HSK 3.0 (2021), xem `docs/HSK.md`.

## Phase 1: nền tảng chiến đấu (xong bản đầu)

- [x] Chỉ số nhân vật theo cấp nhân vật (máu, công, thủ), tách khỏi cấp HSK
- [x] Đánh thường (F / chuột trái), đánh mạnh (G), né (Q), đỡ (giữ V / chuột phải), thể lực
- [x] `monsters.json` đủ trường: cấp, máu, công, thủ, tốc độ, tầm phát hiện, tầm đánh, hồi sinh, đồ rơi, xu, XP, hành vi, điểm sinh
- [x] AI: 老虎 giữ lãnh thổ, 兔子 chạy trốn, 狼 đuổi theo (dữ liệu + kiểm thử, chưa thả), boss đổi pha dưới 50% máu (kiểm thử)
- [x] Thanh máu trên đầu quái, số sát thương bay lên, nháy đỏ khi trúng, đẩy lùi, quái gục và hồi sinh
- [x] Đồ rơi (老虎的牙齿, xu, XP), người chơi gục và hồi sinh ở làng
- [x] Đảo rừng 森林 (E) phía nam, cầu AE mở từ đầu
- [ ] Âm thanh đánh, gầm (để Phase 11)
- [ ] Mô hình quái có giấy phép thay cho khối hình đơn giản (để Phase 11)

## Phase 2: hệ nhiệm vụ (tiếp theo)

- [ ] `quests.json` dạng dữ liệu: loại (săn, thu thập, giao hàng, nói chuyện, hằng ngày), cấp HSK, từ cần dạy trước, mục tiêu, thưởng
- [ ] NPC 村长 ở làng: 村子附近有一只老虎，请你去消灭它！ dạy 老虎, 消灭, 附近 trước khi giao
- [ ] Theo dõi tiến độ săn bằng `kills`, nộp 老虎的牙齿
- [ ] Một nhiệm vụ thu thập (ví dụ 三朵花 / 五棵草) dùng hệ lượng từ
- [ ] Bảng nhiệm vụ HUD đọc từ hệ mới

## Phase 3–11 (chưa làm)

- Phase 3: nhiệm vụ hằng ngày HSK1/HSK2, cấp ngôn ngữ (đếm từ đã biết theo cấp HSK)
- Phase 4: cửa hàng 商人, trang bị 铁匠, túi đồ có số ô
- Phase 5: sách kỹ năng 火球, 治疗, 快跑, 保护, 冰冻, 雷电 (đọc đúng tên để học, phím 1–6)
- Phase 6: NPC 村长, 商人, 铁匠, 药师, 老师, 猎人, 守卫 có lịch đi lại
- Phase 7: 新手村, 发光森林, 森林深处 (thả 狼), 山谷, 天空之城, 竞技场, 藏书阁
- Phase 8: nội dung HSK 3–6
- Phase 9: đấu trường (đánh NPC, đấu từ vựng)
- Phase 10: nhiều người chơi thật: **cần máy chủ và chi phí, sẽ hỏi trước khi làm**
- Phase 11: đánh bóng, âm thanh, mức đồ họa trung bình
