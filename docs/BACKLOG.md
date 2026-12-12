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

## Phase 2: hệ nhiệm vụ (xong bản đầu)

- [x] `src/data/missions.json` dạng dữ liệu: loại (hunt, collect, talk, daily, delivery), người giao, điều kiện mở (`requires`), từ phải dạy trước (`teach`), mục tiêu (kill / collect / say), nộp đồ, thưởng. Cấp HSK của nhiệm vụ tính từ từ vựng (`missionHsk`)
- [x] NPC 村长 đứng bên kia cầu nhỏ phía nam: dạy 老虎, 附近, 消灭 (người chơi phải nói lại từng từ) rồi mới nói 村子附近有一只老虎，请你去消灭它！
- [x] Tiến độ săn đếm từ lúc nhận việc (`kills` trừ `killBase`), nộp 老虎的牙齿 bằng 给你 hoặc 我打败了老虎
- [x] Nhiệm vụ thu thập 找三朵蓝色的花 (mở sau khi diệt hổ), tiến độ ghi bằng lượng từ đúng (一只老虎, 三朵蓝色的花)
- [x] Bảng nhiệm vụ HUD (J) và dấu vàng trên đầu NPC khi có việc mới hoặc đủ điều kiện nộp
- [ ] Gộp chuỗi truyện cũ (`story.json`) và việc 王奶奶 vào cùng hệ nhiệm vụ (để sau, đang chạy tốt riêng)

## Phase 3: nhiệm vụ hằng ngày HSK 1–2, cấp tiếng Trung (xong bản đầu)

- [x] Cấp tiếng Trung tách khỏi cấp nhân vật: đạt HSK L khi biết ≥ 60% từ HSK 1…L có trong game (`src/language/level.ts`), hiện ở góc phải HUD (汉语 HSK …)
- [x] Bảng tin hằng ngày có 5 việc: nói một từ (ưu tiên HSK 1–2, có nhãn HSK), hái 2 cây, hỏi nghĩa biển, **nói cụm số lượng đúng lượng từ** (两杯水, 三朵花…; nói sai lượng từ không tính; máy nghe 3朵花 vẫn được), **hạ 2 兔子** ở rừng
- [ ] Chuỗi nhiệm vụ hằng ngày theo cấp HSK 2 trở lên (khi có thêm nội dung HSK 2–3)

## Phase 4–11 (chưa làm)

- Phase 4: cửa hàng 商人, trang bị 铁匠, túi đồ có số ô
- Phase 5: sách kỹ năng 火球, 治疗, 快跑, 保护, 冰冻, 雷电 (đọc đúng tên để học, phím 1–6)
- Phase 6: NPC 村长, 商人, 铁匠, 药师, 老师, 猎人, 守卫 có lịch đi lại
- Phase 7: 新手村, 发光森林, 森林深处 (thả 狼), 山谷, 天空之城, 竞技场, 藏书阁
- Phase 8: nội dung HSK 3–6
- Phase 9: đấu trường (đánh NPC, đấu từ vựng)
- Phase 10: nhiều người chơi thật: **cần máy chủ và chi phí, sẽ hỏi trước khi làm**
- Phase 11: đánh bóng, âm thanh, mức đồ họa trung bình
