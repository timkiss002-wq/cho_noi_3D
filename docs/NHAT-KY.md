# Nhật ký phát triển Chợ Nói

| Ngày | Giai đoạn | Nội dung chính |
|---|---|---|
| 2026-12-12 | Chặng 0 | Trang thử giọng (`#thu-giong`): Web Speech API, so pinyin bỏ dấu, 30 từ mẫu |
| 2026-12-12 | Chặng 1 | Quầy ăn sáng 王记早点: bộ khớp ý định theo pinyin, số 一–十, lượng từ, nhiệm vụ mua món |
| 2026-12-12 | Thế giới mở, giai đoạn 1 | Góc nhìn thứ ba (WASD, Shift, Space, E, C, Esc), làng nổi 4 đảo, cầu mở theo cấp, thác, sông, cây lớn, đom đóm, bloom, chế độ đồ họa thấp; vật lý tự viết |
| 2026-12-12 | Hỗ trợ đọc | pinyin dưới chữ Hán, thẻ đọc (R), hỏi 这个汉字是什么意思？, sổ từ |
| 2026-12-12 | Kiếm xu + thanh no | 王奶奶 giao việc hái 草 / 黄色的草药 / 蓝色的花 bằng giọng nói (giữ T), quầy thu tiền, thanh no giảm dần, ăn để hồi |

Quyết định kỹ thuật và lưu ý: xem README.md (mục Cấu trúc, Giới hạn hiện tại).
- Không dùng LLM cho hành động trong game: ý định khớp theo luật, dữ liệu ở `src/data/*.json`.
- Mô hình người chơi RobotExpressive (Quaternius, CC0) nhúng vào JS vì nền tảng artifact không nhận file .glb.
- drei `<Html>` lỗi với React 19 StrictMode: dùng lớp DOM phủ và sprite vẽ bằng canvas.
| 2026-12-12 | Thiết kế nội dung | Tài liệu chấm điểm 55 ý tưởng (Claude Doc); chọn 3 nhóm triển khai |
| 2026-12-12 | Nhóm 1 | 4 NPC mới (孙爷爷, 陈医生, 张阿姨, 李师傅), chuỗi truyện hồi 1 (`src/data/story.json`), hỏi đường …在哪儿？ có cột sáng dẫn đường (`src/data/places.json`) |
| 2026-12-12 | Nhóm 2 | Mini-game 你当老板 (nghe khách gọi món, nói tổng tiền) và 猜灯谜 (ghép chữ 日+月=明, `src/data/riddles.json`); NPC 赵老师; câu chuyện thêm Q7, Q13 |
| 2026-12-12 | Nhóm 3 | Ôn tập ngầm: bảng tin 公告栏 (3 việc/ngày), vẹt 鹦鹉 (dạy từ, nhại, đố), NPC hỏi lại từ cũ theo hộp Leitner (`src/review/`) |
| 2026-12-12 | Giao diện gọn | Bảng nhiệm vụ và dòng phím có nút ☰ thu gọn (J, H); biển hiệu, tên chỉ hiện chữ Hán, giữ Tab để xem pinyin, nghĩa, thẻ đọc |
| 2026-12-12 | Master prompt Phase 0 | Kiểm tra dự án, chọn chuẩn HSK 3.0 (nguồn MIT, `docs/HSK.md`), từ điển game `vocab.json` có cấp HSK + câu ví dụ, kiểm thử ngôn ngữ, hệ lượng từ, `docs/BACKLOG.md` |
| 2026-12-12 | Master prompt Phase 1 | Chiến đấu: đánh thường/mạnh, né, đỡ, thể lực, máu; `monsters.json`; AI 老虎 giữ lãnh thổ, 兔子 chạy trốn; đảo rừng 森林 phía nam; đồ rơi 老虎的牙齿; gục và hồi sinh |
| 2026-12-12 | Master prompt Phase 2 | Hệ nhiệm vụ dữ liệu hóa (`missions.json`, `src/quest/`): dạy từ trước khi giao việc, nhiệm vụ săn 消灭老虎 và thu thập 找三朵蓝色的花 của NPC mới 村长; tiến độ trên HUD, dấu vàng |
| 2026-12-12 | Master prompt Phase 3 | Cấp tiếng Trung (HSK) tách khỏi cấp nhân vật; bảng tin hằng ngày thêm việc nói cụm số lượng đúng lượng từ và săn 兔子, ưu tiên từ HSK 1–2 |
| 2026-12-12 | Master prompt Phase 4 | Lò rèn 铁匠: mua trang bị bằng câu nói có lượng từ (一把木剑, 一件衣服), sửa lượng từ sai, bán 老虎的牙齿; 4 ô trang bị cộng công/thủ; menu trang bị |
| 2026-12-12 | Master prompt Phase 5 | 6 kỹ năng có hiệu ứng thật, học ở 赵老师 bằng cách nói lại tên; dùng bằng phím 1–6 hoặc giọng nói (giữ T) |
| 2026-12-12 | Master prompt Phase 6 | Giờ trong game, NPC có lịch đi lại (商人, 猎人, 守卫); 商人 bán 药水 theo lượng từ 瓶; 猎人 giao 打两只兔子 |
| 2026-12-12 | Master prompt Phase 7 | Thế giới mở rộng: đảo 森林深处 có bầy 狼, boss 狼王 ở 山谷, 藏书阁 với kệ sách kỹ năng và 书生 dạy miễn phí; quái không vượt cầu |
| 2026-12-12 | Master prompt Phase 8 | 44 từ HSK 3–6 (HSK 3.0) gắn với thế giới; bài đọc HSK ở 赵老师 / 书生 (我想学新词), học lần lượt theo cấp; bảng tin và ôn tập dùng từ cấp cao hơn khi người chơi lên cấp |
| 2026-12-12 | Master prompt Phase 9 | Đấu trường 竞技场 trên 天空之城: thách đấu 3 đối thủ hình người theo bậc (我要挑战), 词语PK 3 bậc nói từ theo nghĩa, có thưởng và ghi log |
| 2026-12-12 | Master prompt Phase 10–11 | Bỏ Phase 10 (chơi một người). Phase 11: thêm mức đồ họa trung bình, âm thanh tổng hợp có nút tắt |
| 2026-12-13 | Mỹ thuật GĐ1: làng | Trời xanh ngọc, núi đá vôi kiểu Trương Gia Giới, mây mềm; nhà gỗ mái ngói cong, cổng 牌坊 新手村, đá lát, lối đất; xóm tây có 村长家 (村长 dời về đây) và 练武场 với cọc 木桩 đánh được; bụi cây, đá rêu |
| 2026-12-13 | Mỹ thuật GĐ2: rừng phát sáng | Cây cổ thụ dựng thủ tục (cả cây làng), cây rừng phát sáng, dương xỉ, nấm tím, ao sen và thác nhỏ, gỗ mục, ánh sáng lạnh khi vào rừng; đồ hái mới 蓝色的蘑菇 / 发光的花 / 灵芝 có lấp lánh, 2 việc mới của 王奶奶 |
| 2026-12-13 | Mỹ thuật GĐ3: khu NPC | 药店 có tủ thuốc, giàn phơi, chum, hồ lô; 陈医生 mua 灵芝/发光的花/蓝色的蘑菇/黄色的草药 và bào chế 药水; lò rèn có ống khói, bễ, thùng tôi; cờ 酒 ở 客栈; sư tử đá trước 村长家 |
| 2026-12-13 | Mỹ thuật GĐ4: ngày đêm, thời tiết | Trời, nắng, sương, mây đổi theo giờ game; đêm có sao, trăng, đèn lồng; thời tiết 晴天/阴天/下雨 theo ngày, có mưa và gió; hỏi giờ, hỏi thời tiết với dân làng; thêm từ 天气, 晴天, 阴天, 下雨 |
| 2026-12-13 | Mỹ thuật GĐ5: khu bí mật | Hang đá pha lê (rừng sâu), phế tích 古庙 (山谷), góc sau tháp (藏书阁) có rương báu; nói 打开 để mở, nhận xu/药水/灵芝 và từ mới 发现/古代/秘密; hỏi đường tới 山洞, 古庙; sửa cột đá nền đâm xuyên đảo rừng sâu |
| 2026-12-13 | Mỹ thuật GĐ6: tối ưu | Gộp lưới tĩnh theo vật liệu và ô 24 m, bể đèn điểm cố định theo mức đồ họa, bỏ đèn bật tắt của rơi đồ/cầu lửa, ẩn đồ hái và NPC ở xa; draw call ở làng giảm 47% (1724 → 918), rừng 963 → 565 |
| 2026-12-13 | Giáo trình HSK 2.0 · GĐ1 | Đổi chuẩn chính sang HSK 2.0; nhập 4.993 từ (MIT + CVDICT CC BY-SA cho nghĩa Việt, ghi rõ chưa duyệt) với kiểm định; engine giáo trình (từ mới/cộng dồn, cổng thi lên cấp), trạng thái học từng từ + ôn ngắt quãng, kiểm tra câu ví dụ theo vốn từ; bảng tiến độ HSK (phím K); bài 新词 dạy theo cấp đang học |
| 2026-12-13 | Giao diện gọn + chim cưỡi 小云 | HUD mới: thẻ "Mục tiêu" chỉ hiện 1 việc quan trọng nhất, J mở sổ nhiệm vụ có tab (Chợ sáng/Câu chuyện/Nhiệm vụ/Bảng tin/Việc làm), cụm chỉ số gọn góc phải, icon SVG thay emoji, bảng phím chia nhóm; đảo mới 云巢 (cầu AG từ làng, tổ chim, cột đậu) và 天湖 (đảo trời chỉ bay tới, hồ, đình, thác, rương 60 xu); chim cưỡi 小云 tự thiết kế: gọi bằng giọng 小云，过来！, E cưỡi/đáp, W bay theo hướng nhìn, lệnh 快/慢/上去/下去/下来/回家; đàn chim + hạc lượn quanh đảo; âm thanh nền (gió theo tốc độ bay, chim hót ban ngày, dế ban đêm, mưa), tiếng vỗ cánh; đèn viền, sương loãng khi bay cao; từ mới 飞/鸟/过来/回家/慢 |
| 2026-12-13 | Đảo rộng + thẻ tre + nhân vật | Mọi đảo rộng ra (bán kính ×1,4–1,7, dời xa tâm, nội dung giữ chỗ trên từng đảo qua src/environments/expand.ts, cầu/sông dài theo, cây viền đất mới); sổ học HSK và thẻ bài học trong hội thoại thành thẻ tre 竹简 chữ ngang, dây buộc, ấn đỏ 学; người chơi có nón lá, khăn quàng bay theo tốc độ, ống tre sau lưng, phối màu riêng; NPC mặc hán phục (cổ chéo, đai, tay áo rộng), mặt chi tiết (mắt, lông mày theo tâm trạng, chớp mắt, thở) |
| 2026-12-13 | Nhân vật người riêng | Thay thân robot của người chơi bằng thân người dựng thủ tục (src/characters/HumanBody.tsx): áo ngắn đỏ son viền ngà, đai xanh ngọc, quần sẫm, ủng, tóc búi, mặt có mắt chớp, nón lá, khăn bay, ống tre đựng thẻ chữ; tư thế tính tại chỗ (humanPose.ts: đứng thở, đi, chạy, nhảy, vẫy, đấm, ngã, ngồi chim) trộn mượt; bỏ PlayerGear |
| 2026-12-18 | Nông trại, câu cá, thân thiết, chấm phát âm | Đảo 农场 (cầu từ xóm tây) với 刘大叔, 6 ô ruộng trồng bằng giọng (种菜/种西瓜 → 浇水 → 收), gà 喂鸡, bò 牛奶, 3 nhiệm vụ; câu cá ở 河边 / hồ (钓鱼 → 拉) với 李师傅 và 鱼竿; độ thân thiết NPC (chào, xong việc, 送你… quà theo sở thích) + nhiệm vụ quan hệ ở bậc 朋友; chấm phát âm từng âm tiết khi học từ mới (sai thanh, gần đúng, thiếu); 王奶奶 đúng kịch bản 你找到草了吗？→ 找到了 → 给你十二个金币, việc 2 gồm 黄色的草药 + 蓝色的花; giảm dần pinyin/tiếng Việt theo cấp HSK; Enter gõ lệnh thay micro; tách gói JS 3,6 MB thành 9 tệp; sửa camera bị cổng làng che lúc vào game. 498 test. Báo cáo: docs/BAO-CAO-KIEM-THU.md |
