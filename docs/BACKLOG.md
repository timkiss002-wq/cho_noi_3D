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

## Phase 4: kinh tế và trang bị (xong bản đầu)

- [x] NPC 铁匠 (thợ rèn, cạnh 客栈, có đe và lò): bán 木剑, 铁剑 (一把), 帽子 (一顶), 衣服 (一件), 鞋 (一双); hỏi giá …多少钱; nói 剑 không rõ thì hỏi lại 木剑还是铁剑？; nói sai lượng từ (一个木剑) thì được sửa (是一把木剑) nhưng vẫn bán
- [x] Thu mua 老虎的牙齿 (25 xu): 我要卖老虎的牙齿
- [x] 4 ô trang bị (vũ khí, đầu, thân, chân), tự trang bị món tốt hơn, cộng vào công/thủ khi đánh
- [x] Menu Esc: trang bị (bật/tắt), đồ nhiệm vụ, chiến lợi phẩm, chỉ số công/thủ
- [ ] 商人 riêng (bán thuốc hồi máu) và giới hạn ô túi: để Phase 6

## Phase 5: kỹ năng (xong bản đầu)

- [x] `src/data/skills.json`: 火球 (cầu lửa bay, ×2), 治疗 (hồi 35% máu), 快跑 (tốc độ ×1,6 trong 6 giây), 保护 (khiên giảm 50% sát thương 6 giây), 冰冻 (đóng băng quái trong 4,5 m, 3 giây), 雷电 (sét đánh quái gần nhất trong 8 m, ×2,6); hồi chiêu và thể lực
- [x] Học ở 赵老师: 我要学火球 → trả xu → cô đọc mẫu → người chơi nói lại đúng tên thì mới học được
- [x] Dùng bằng phím 1–6, bấm ô trên thanh kỹ năng, hoặc giữ T nói tên kỹ năng (火球！); khi dùng, tên kỹ năng hiện và được đọc to
- [x] Hiệu ứng thật: cầu lửa có va chạm, quái đóng băng chuyển xanh và đứng yên, tia sét, khiên trong suốt, vòng hồi máu, vòng chạy nhanh
- [x] Sách kỹ năng: đọc kệ sách trong 藏书阁 rồi học miễn phí ở 书生 (Phase 7)

## Phase 6: thêm NPC, lịch sinh hoạt (xong bản đầu)

- [x] Giờ trong game (1 phút thật = 1 giờ, bắt đầu 早上八点), đồng hồ chữ Hán trên HUD
- [x] Lịch NPC (`schedule` trong `npcs.json`, `src/npc/schedule.ts`): 商人 đi dọc phố ban ngày rao 药水, tối về 客栈; 猎人 ban ngày ở rừng, tối về làng qua hai cây cầu; 守卫 tuần tra đầu rừng cả ngày. NPC dừng lại và quay về phía người chơi khi tới gần. Kiểm thử: mọi đoạn đường NPC đi đều trên mặt đất và không xuyên vật cản
- [x] 商人 bán 药水 (一瓶 5 xu, 我要两瓶药水, sửa lượng từ sai); uống bằng X, giữ T nói 喝药水, hoặc nút trong menu
- [x] 猎人 giao nhiệm vụ 打两只兔子 (dạy 兔子, 只, 打 trước)
- [x] Hỏi đường tới NPC đang đi (商人在哪儿？) chỉ vị trí hiện tại
- Đã có từ trước: 村长, 铁匠, 老师 (赵老师), 药师 (陈医生 trong chuỗi truyện)

## Phase 7: mở rộng thế giới (xong bản đầu)

- [x] Tên vùng: 新手村 (làng), 发光森林 (đảo E, cấp 1), 森林深处 (đảo F mới, cầu EF, cấp 2, 3 con 狼 đuổi theo), 藏书阁 (đảo B, cấp 2), 山谷 (đảo C, cấp 3), 天空之城 (đảo D, cấp 4)
- [x] Boss 狼王 ở 山谷 (320 máu, pha 2 dưới 50% máu), rơi 狼王的毛皮 bán cho 铁匠 60 xu
- [x] Quái chỉ đi trong đảo của mình (không lao qua cầu)
- [x] 藏书阁: 6 kệ sách quanh tháp, mỗi kệ ghi tên một kỹ năng; chỉ vào kệ hỏi 这个汉字是什么意思 để thêm từ vào sổ; NPC 书生 dạy miễn phí kỹ năng đã đọc, từ chối kỹ năng chưa đọc
- [x] Biển báo mới cho các vùng, 狼王, 书生
- [ ] 竞技场: để Phase 9, đặt trên 天空之城

## Phase 8: nội dung HSK 3–6 (xong bản đầu)

- [x] Thêm 44 từ HSK 3.0 cấp 3–6 gắn với thế giới game (武器, 胜利, 敌人, 宝石, 冠军, 熊, 英雄, 探索…), mỗi từ có pinyin, nghĩa, lượng từ, câu ví dụ; cấp HSK lấy từ danh sách nguồn, kiểm thử đối chiếu (không tự gán cấp)
- [x] Bài đọc HSK ở 赵老师 và 书生: nói 我想学新词 / 我要读书 → thầy dạy một từ mới kèm câu ví dụ, người chơi nói lại → vào sổ từ. Học lần lượt: từ HSK L chỉ mở khi cấp tiếng Trung ≥ L − 1
- [x] Từ HSK mới được ôn (hộp Leitner, vẹt) và bảng tin hằng ngày chọn từ tới cấp HSK (cấp tiếng Trung + 1)
- [ ] Nhiệm vụ riêng cho từng cấp HSK 3–6 (đối thoại dài hơn, câu ghép): để sau

## Phase 9: đấu trường 竞技场 (xong bản đầu)

- [x] Sàn đấu tròn trên 天空之城 (đảo D, cấp 4) với 4 cột đèn, biển 竞技场 / 挑战; NPC 擂主 ở lối vào (thay chòi nông trại cũ)
- [x] Đánh NPC: nói 我要挑战 (hoặc 我要挑战士兵) → đối thủ hình người lên sàn: 木头人 (Lv 2) → 士兵 (Lv 3) → 冠军 (Lv 5, có pha 2). Phải thắng lần lượt; chạy ra khỏi sàn hoặc bị hạ là thua; thắng lần đầu có thưởng thêm 10/25/60 xu
- [x] 词语PK: nói 词语PK / 我要参加词语比赛 → 擂主 đưa nghĩa tiếng Việt, người chơi nói từ tiếng Trung trước khi hết giờ; đúng thì đối thủ mất máu (đúng liền 3 câu đánh mạnh hơn), sai thì mình mất máu và từ đó được ghi vào sổ để ôn. 3 bậc 初级 (HSK 1–2), 中级 (tới HSK 3), 高级 (tới HSK 6), mở lần lượt
- [x] Ghi log mỗi câu trả lời PK (scene `arena:pk:<bậc>`) cho dữ liệu nghiên cứu
- [ ] Bảng xếp hạng: cần máy chủ (Phase 10)

## Phase 10: nhiều người chơi: **hủy** (người dùng chọn chơi một mình, 2026-12-12)

## Phase 11: đánh bóng (xong bản đầu)

- [x] 3 mức đồ họa Cao / Trung bình / Thấp (`src/settings/quality.ts`)
- [x] Âm thanh tổng hợp bằng Web Audio (đánh, bị đánh, nhặt xu, lên cấp, đúng/sai, kỹ năng, thắng), có nút tắt trong menu
- [x] Dời cây che camera ở 藏书阁

## Giáo trình từ vựng HSK 2.0 (yêu cầu 2026-12-13)

- [x] GĐ1: nhập + kiểm định HSK 2.0 (4.993 từ, pinyin, từ loại, nghĩa Việt 98%), engine giáo trình, trạng thái học từng từ, bảng tiến độ (K), bài đọc theo cấp đang học
- [ ] Đối chiếu văn bản gốc: HSK 3 thiếu 1 dòng, HSK 4 dư 1 dòng
- [ ] Duyệt nghĩa Việt CVDICT (≈4.900 từ, ưu tiên HSK 1–2)
- [ ] GĐ2: thầy + bài học dạng cuộn giấy, phát âm, viết nét, ví dụ theo ngữ cảnh, bài kiểm tra nhiều kiểu, bài thi lên cấp
- [ ] GĐ3: khóa nhiệm vụ/kỹ năng theo từ đã thuộc, kiểm tra câu chữ NPC/nhiệm vụ/vật phẩm
- [ ] GĐ4: giáo trình HSK 1–4 theo từng địa điểm trong 新手村
- [ ] GĐ5: HSK 5–6

## Giao diện gọn + chim cưỡi (yêu cầu 2026-12-13, xong bản đầu)
- [x] HUD gọn: 1 mục tiêu chính, sổ nhiệm vụ có tab (J), chỉ số gọn, icon SVG, token màu chung
- [x] Đảo 云巢 (G, cầu AG) và 天湖 (H, chỉ bay tới) + rương 天湖
- [x] Chim cưỡi 小云 (src/mount): gọi/điều khiển bằng giọng, bay theo camera, tự về tổ (回家)
- [x] Đàn chim trang trí, âm thanh nền tổng hợp, đèn viền
- [ ] Nhiệm vụ dạy cưỡi chim ở NPC (người nuôi chim), đua bay qua vòng mây đọc chữ Hán
- [ ] Hội thoại (DialoguePanel) và menu tạm dừng theo tông HUD mới
- [x] Đảo rộng hơn (expand.ts), sổ học thẻ tre, nón lá/khăn/ống tre cho người chơi, NPC hán phục mặt chi tiết
- [ ] Bài học dạng cuộn thẻ tre của luồng HSK có thể dùng lại class `.bamboo` / biến CSS `--bamboo-bg`

## Hoàn thiện tự động (2026-12-18, xong bản đầu)
- [x] 王奶奶 đúng kịch bản đặc tả (你找到草了吗？/ 找到了 / 给你十二个金币), việc nhiều món 黄色的草药 + 蓝色的花
- [x] 农场: đảo K, ruộng, gà, bò, 刘大叔 + 3 nhiệm vụ, mua hạt / bán nông sản
- [x] 河边: câu cá (钓鱼 → 拉), 李师傅 + nhiệm vụ 钓三条鱼, cá bán được
- [x] Thân thiết NPC + quà + nhiệm vụ quan hệ (王奶奶, 刘大叔, 李师傅)
- [x] Chấm phát âm theo âm tiết (ước lượng từ chữ máy nghe được)
- [x] Giảm dần trợ giúp tiếng Việt theo cấp HSK
- [x] Ô gõ lệnh ngoài hội thoại (Enter)
- [x] Tách gói JS, mô hình robot tải động; camera lúc vào game
- [ ] Bài thi lên cấp HSK có giao diện (GĐ2 giáo trình)
- [ ] Nhiệm vụ hằng ngày nông trại / câu cá trên bảng tin
- [ ] Đo FPS trên GPU thật
