# Chợ Nói · 云上村: làng nổi học tiếng Trung

Game 3D góc nhìn thứ ba trên web. Người chơi đi lại trong một làng Trung Hoa trên các đảo nổi, đến quầy ăn sáng và **nói tiếng Trung** với 老板 để mua đồ, kiếm xu, lên cấp và mở cầu sang đảo mới.

## Chạy

```bash
npm install
npm run play       # CHƠI: dựng bản tối ưu rồi mở http://localhost:4173 (mượt hơn dev nhiều)
npm run dev        # cho lập trình: http://localhost:5173, chậm hơn vì không tối ưu
npm test           # Vitest: 112 kiểm thử
npm run build      # xuất ra dist/
npm run preview    # chạy thử bản build
```

## Điều khiển

| Phím | Việc |
|---|---|
| W A S D | Đi (theo hướng camera) |
| Shift | Chạy |
| Space | Nhảy (trong hội thoại: giữ để nói) |
| Chuột | Xoay camera 360° (nhấp vào cảnh để khóa chuột; nếu trình duyệt không cho khóa thì kéo chuột) |
| Lăn chuột | Camera gần / xa |
| E | Nói chuyện với NPC ở gần |
| C | Bật/tắt camera điện ảnh (bay quanh các đảo) |
| R | Khi nhìn vào biển hiệu/tên ở gần: nghe đọc mẫu |
| Giữ T | Micro chung ngoài hội thoại: đứng cạnh cây thì nói tên cây để hái (草, 黄色的草药, 蓝色的花); ở bờ nước nói 钓鱼 rồi 拉 khi cá cắn; ở ruộng nói 种菜 / 种西瓜 / 浇水 / 收; cạnh gà 喂鸡, cạnh bò 牛奶; 我要吃包子 để ăn; 这个汉字是什么意思？ để hỏi nghĩa biển đang nhìn |
| Enter | Ô gõ lệnh tiếng Trung (cùng luật với giữ T) khi không dùng được micro |
| F / chuột trái (khi đã khóa chuột) | Đánh thường |
| G | Đánh mạnh (tốn thể lực, chậm hơn, sát thương ×2.2) |
| Q | Lướt né (không mất máu trong 0,35 giây) |
| Giữ V / chuột phải | Đỡ đòn (quay mặt về phía quái: chỉ chịu 25% sát thương, tốn thể lực) |
| 1–6 | Kỹ năng đã học (火球, 治疗, 快跑, 保护, 冰冻, 雷电) |
| X | Uống 药水 (hồi 40% máu) |
| Esc | Menu (tiếp tục, túi đồ, đồ họa cao/thấp, độ nhạy chuột, thử giọng, tải nhật ký CSV, chơi lại) |

## Kiểm thử thủ công (5 phút)

1. Bấm **Vào làng**, giữ W đi thẳng tới quầy 王记早点 (có viên kim cương vàng trên đầu 老板).
2. Khi hiện **[E] Nói chuyện · 老板**, nhấn E. Khung hội thoại mở ở dưới, camera lia qua vai.
3. Giữ nút micro (hoặc Space) và nói 包子, hoặc gõ 包子. 老板 lấy 1 bánh bao và hỏi 要几个？. Nói 就这些 để xong nhiệm vụ 1 (+20 xu, +20 XP).
4. Nhiệm vụ 2: 我要两个包子和一杯豆浆, rồi 就这些. Lúc này đạt cấp 2, cổng 商业街 mở và bạn đi qua cầu đá sang đảo tháp chùa được.
5. Thử nói nhầm (我要饺子) rồi sửa (不是，我要包子); nói linh tinh để thấy 老板 nghiêng đầu hỏi 你说什么？
6. Đi ra sau quầy gặp **王奶奶** (bà tóc bạc). E → nói 你好 → bà nhờ hái 5 棵草 → nói 好的. Đến các bụi cỏ có vòng sáng, giữ T nói 草 (mỗi lần máy đọc lại 草). Đủ 5 thì quay lại, bà hỏi 你找到草了吗？, trả lời 找到了 (hoặc 给你) → 太好了！给你十二个金币。(+12 xu, +10 XP). Việc kế tiếp: 请帮我找黄色的草药和蓝色的花 (3 thảo dược vàng + 2 hoa xanh). Nói thiếu 草药 thì bà nhắc nói đủ tên; nói nhầm cây thì được sửa.
7. Thanh 🍚 giảm dần (~8 phút từ đầy về 0). Mua 包子 ở quầy (trả xu khi nói 就这些), rồi giữ T nói 我要吃包子 hoặc Esc → Ăn. Đói dưới 25 không chạy được, về 0 thì đi chậm.
8. Esc → Đồ họa: Thấp. Kiểm tra cảnh vẫn mượt trên máy yếu. Nhấn C để xem camera điện ảnh.

## Hỗ trợ đọc chữ Hán

- Dữ liệu biển hiệu và tên ở `src/data/signs.json` (chữ, pinyin, nghĩa Việt, tách từng từ). Chữ chưa có trong dữ liệu vẫn có pinyin tự sinh.
- Nhìn vào biển hoặc tên nhân vật trong vòng 6 m là hiện thẻ đọc; chữ đó tự vào **Sổ từ** (Esc để xem, nghe lại).
- Mặc định biển hiệu và tên chỉ hiện chữ Hán. Giữ **Tab** để xem pinyin, nghĩa và thẻ đọc; Esc → "Luôn hiện pinyin và nghĩa" để bật cố định. Bảng nhiệm vụ (J) và dòng phím (H) có nút ☰ thu gọn.
- Ý định mới `ask_meaning` (这个汉字是什么意思 / 这个怎么读 / 包子是什么意思…) dùng được với trợ lý (giữ T) và khi đang nói chuyện với NPC (hỏi về biển vừa nhìn hoặc món được nhắc).

## Kiếm xu và thanh đói

- Dữ liệu: `src/data/gatherables.json` (cây hái: chữ, pinyin, lượng từ, các cách nói được chấp nhận, cách nói thiếu, giá, vị trí), `src/data/jobs.json` (việc của 王奶奶: cần bao nhiêu, thưởng, câu giao việc, chỉ chỗ), `food` trong `items.json`.
- Luật thuần có test: `src/game/hunger.ts`, `src/game/jobs.ts`, `src/nlu/gather.ts` (khớp cụm dài nhất, nghe gần đúng thanh điệu vẫn nhận), `src/gather/command.ts` (quyết định lệnh giữ T).
- Bắt đầu với 10 xu, 80 no. Cây hái xong mọc lại sau 45 giây. Mỗi lần nói được ghi vào nhật ký CSV (`gather:<id>`, ý định `voice_pick` / `voice_partial` / `voice_wrong` / `voice_eat`…).
- Thêm `?debug` vào URL để lộ `window.__cn` cho kiểm thử tự động.

## Câu chuyện, mini-game, ôn tập

- Câu chuyện “Lễ hội đèn lồng” (`src/data/story.json`): mở sau việc đầu tiên của 王奶奶. 孙爷爷 → 陈医生 → 孙爷爷 → 张阿姨 → 赵老师 (猜灯谜) → 老板 (你当老板). Thêm bước mới chỉ cần sửa JSON (kiểu `accept`, `say`, `give`, `minigame`).
- Hỏi đường với mọi NPC hoặc giữ T: 药店在哪儿？ / 茶馆怎么走？ → trả lời theo hướng đang nhìn (前面/后面/左边/右边) + cột sáng (`src/data/places.json`).
- Mini-game: 你当老板 (nói chuyện với 老板 → nút mini-game; nghe khách gọi món, chọn đúng, nói tổng tiền), 猜灯谜 (赵老师; ghép chữ 日+月=明, `src/data/riddles.json`).
- Ôn tập: bảng tin 公告栏 (3 việc/ngày từ sổ từ), vẹt 鹦鹉 cạnh quán trà (dạy từ, vẹt nhại lại khi bạn đứng gần, vẹt đố lại), dân làng đôi khi hỏi “… 中文怎么说？” theo lịch Leitner (`src/review/`).
- Tài liệu thiết kế, chấm điểm 55 ý tưởng: https://claude.ai/artifact/8dBWzxhmJqDLNLBGJgpscv

## Cấu trúc

```
src/
  characters/   Player.tsx (RobotExpressive + AnimationMixer: Idle/Walking/Running/Jump/Wave), playerState
  camera/       ThirdPersonCamera (theo sau, 360°, không xuyên tường), CinematicCamera, cameraState
  controls/     keyboard.ts (trạng thái phím dùng chung, không gây render lại)
  physics/      world.ts (mặt đất = đảo + cầu dốc, vật cản hộp/tròn, tia camera) + kiểm thử
  environments/ layout.ts (bố cục = nguồn dữ liệu duy nhất cho hình và va chạm)
                FloatingIslands, StoneBridges, ChineseBuildings, Market, River, Waterfalls,
                GiantTrees (cây cổ thụ, cây nhỏ, tia sáng), Vegetation (cỏ, cây phát sáng),
                Particles (đèn trời, đom đóm, hạt sáng), Atmosphere (bầu trời, ánh sáng, sương, mây, núi), World
  npc/          NpcLayer (老板, 小明 đi dạo), InteractionSystem (tầm E), Boss, registry
  dialogue/     DialoguePanel (micro, chữ nghe được, pinyin, nghĩa Việt, nghe mẫu, gợi ý, ô gõ), villager.ts
  nlu/          pinyin không dấu, số lượng, lượng từ, khớp ý định (giữ từ chặng 1)
  game/         stall.ts (luật quầy: tiền, đồ, nhiệm vụ), log.ts (nhật ký utterances)
  economy/      level.ts      inventory/  inventory.ts      store/  gameStore.ts (Zustand)
  speech/       Web Speech API (zh-CN) và dictation khi chạy trong claude.ai, cùng giao diện Recognizer
  ui/           Hud, PauseMenu, StartOverlay, MicButton, TextFallback
  data/         items, quests, npcs, areas, intents, words30 (thêm NPC/nhiệm vụ/khu mà không sửa lõi)
  pages/        VoiceTest (chặng 0: 30 từ × 5 lần, CSV)
```

## Hiệu năng và chế độ đồ họa thấp

**Nếu game giật trên laptop:**
1. Chơi bằng `npm run play` thay cho `npm run dev`.
2. Windows: Settings › System › Display › Graphics › thêm Chrome/Edge › chọn *High performance* (dùng card rời), rồi mở lại trình duyệt. Bấm <kbd>F3</kbd> trong game để xem trình duyệt đang dùng card nào.
3. Cắm sạc (pin thường hạ xung GPU).

**Tối ưu tự động (2026-12-20):**
- Cây cỏ dựng bằng instancing (dương xỉ, hoa chén, rêu, rèm sợi sáng, lá quạt, bụi, đá, cỏ, nấm…) chỉ vẽ phần trong khung nhìn camera và trong tầm xa; khóm ở rìa tầm xa thu nhỏ dần thay vì bật ra (src/environments/instanceCull.ts).
- LOD: dương xỉ và hoa chén ở xa hơn ~22 m dùng hình học ít tam giác hơn (khoảng 1/4).
- Nhân vật, quái, đèn lồng: các khối cùng nhóm xương được gộp thành một lưới, màu ghi vào đỉnh (LocalMerge trong StaticMerge.tsx).
- Bộ tự chỉnh (src/settings/perfGovernor.ts + components/PerfSystem.tsx): đo FPS mỗi 2 giây; dưới 50 FPS thì hạ độ phân giải render, rồi thu tầm vẽ cây cỏ; vẫn dưới 32 FPS thì tự hạ mức đồ họa một nấc (có thông báo). Dư sức thì nâng lại. Tắt được trong Esc › Cài đặt.
- <kbd>F3</kbd> (hoặc `?fps` trên URL): bảng FPS, lệnh vẽ, số tam giác, độ phân giải, tầm cây, tên card đồ họa.
- Số đo cùng góc máy (lệnh vẽ chính + bóng / nghìn tam giác), trước → sau: Cao 1110+261 / 945k → 965+253 / 246k ở điểm xuất phát, rừng 649+117 / 914k → 582+111 / 366k; Thấp 873 / 276k → 722 / 110k.

- Đồ họa **Cao**: bóng đổ 1024 px bám theo người chơi, bloom + SMAA + vignette, 2 600 ngọn cỏ, 220 đom đóm, 4 thác nước, tia sáng.
- Đồ họa **Thấp**: tắt bóng đổ và hậu kỳ, dpr = 1, 700 ngọn cỏ, 70 đom đóm, 2 thác, bỏ tia sáng và hạt sáng.
- Cỏ, đom đóm, nước, thác, sương chuyển động hoàn toàn trên GPU (shader dùng chung một đồng hồ). Cây nhỏ và đèn trời dùng vật liệu chung hoặc instancing. Vị trí nhân vật/camera nằm ngoài React nên không gây render lại.

## Mô hình 3D và giấy phép

Xem `src/assets/models/LICENSES.md`. Nhân vật người chơi và 小明 dùng **RobotExpressive** (Quaternius, CC0 1.0). Mọi thứ khác dựng bằng hình khối Three.js trong mã, không dùng tài sản của GTA hay Avatar.

## Chiến đấu (Phase 1)

- Qua cầu nhỏ trên sông rồi đi tiếp cầu đá phía nam để tới **森林** (rừng, đảo E). Biển 小心老虎 ở đầu cầu.
- **老虎** giữ lãnh thổ: đi tuần quanh hang, chỉ vồ khi bạn bước vào lãnh thổ hoặc đánh nó, đuổi tới mép lãnh thổ rồi quay về và hồi máu. Trước khi vồ nó chồm thấp xuống (0,6 giây): đó là lúc né (Q) hoặc đỡ (V).
- **兔子** thấy người là chạy. Dữ liệu **狼** (đuổi theo) đã có, chưa thả vào bản đồ.
- Hạ quái rơi viên sáng: đi qua để nhặt (老虎的牙齿, xu, XP). Quái hồi sinh sau `respawnSec` giây.
- Máu về 0 thì gục, sau 4 giây tỉnh lại ở làng (không mất đồ). Máu tự hồi khi 6 giây không bị đánh.
- Dữ liệu quái: `src/data/monsters.json` (cấp, máu, công, thủ, tốc độ, tầm phát hiện, tầm đánh, hồi sinh, đồ rơi, xu, XP, kiểu hành vi, điểm sinh). Luật thuần: `src/combat/combat.ts`, `src/combat/ai.ts` (có kiểm thử).
- Cấp nhân vật (XP, mở khu, chỉ số chiến đấu) tách khỏi cấp HSK của từ vựng.

## Nhiệm vụ của 村长 (Phase 2)

- 村长 (trưởng làng, mũ đen áo đỏ) đứng bên kia cầu nhỏ phía nam. Lần đầu nói chuyện, ông dạy từ mới (老虎, 附近, 消灭): nói lại từng từ (giữ Space hoặc gõ) rồi mới nghe nhiệm vụ.
- Nói 好的 để nhận. Hạ 老虎, nhặt 老虎的牙齿, quay lại nói 给你 hoặc 我打败了老虎.
- Xong việc săn hổ, ông giao tiếp 找三朵蓝色的花 (dạy 蓝色, 花, 朵, 找 trước).
- Nhiệm vụ mới chỉ cần thêm vào `src/data/missions.json`; kiểm thử kiểm tra NPC, từ cần dạy, quái, đồ có tồn tại.

## Lò rèn 铁匠 (Phase 4)

- 铁匠 đứng cạnh 客栈, bên đe và lò đỏ. Nói 我要买一把木剑, 铁剑多少钱, 我要一件衣服, 我要卖老虎的牙齿.
- Mỗi món có lượng từ riêng (把, 顶, 件, 双). Nói sai, thợ rèn sửa lại rồi vẫn bán.
- Trang bị cộng công/thủ; xem và đổi trong menu Esc.

## Kỹ năng (Phase 5)

- Gặp 赵老师, nói 我要学火球 (hoặc 治疗, 快跑, 保护, 冰冻, 雷电). Trả xu, cô đọc mẫu, bạn nói lại đúng tên là học được.
- Dùng: phím 1–6, bấm ô trên thanh kỹ năng, hoặc giữ T nói tên kỹ năng.

## NPC có lịch sinh hoạt (Phase 6)

- Đồng hồ giữa màn hình: 1 phút chơi = 1 giờ trong game. 商人 rao 药水 dọc phố ban ngày, tối về 客栈. 猎人 ở rừng ban ngày, tối về làng. 守卫 tuần tra đầu rừng.
- Mua thuốc: 我要两瓶药水. Uống: phím X hoặc giữ T nói 喝药水.

## Thế giới mở rộng (Phase 7)

- 发光森林 (qua cầu phía nam, cấp 1) có 老虎 và 兔子; đi tiếp qua cầu nữa là 森林深处 (cấp 2) với bầy 狼.
- 山谷 (cấp 3) có boss 狼王. 天空之城 (cấp 4) để dành cho đấu trường.
- 藏书阁 (cấp 2): chỉ vào kệ sách, hỏi 这个汉字是什么意思, rồi nói với 书生 我要学冰冻 để học miễn phí.

## Bài đọc HSK (Phase 8)

- Nói với 赵老师 hoặc 书生: 我想学新词 (hoặc 我要读书). Thầy dạy một từ mới kèm câu ví dụ; nói lại đúng là từ vào sổ. Từ HSK 3–6 mở dần theo cấp tiếng Trung.

## Đấu trường (Phase 9)

- Lên 天空之城 (cấp 4), gặp 擂主. Nói 我要挑战 để đấu võ (木头人 → 士兵 → 冠军), hoặc 词语PK để đấu từ vựng: nghe nghĩa tiếng Việt, nói từ tiếng Trung trước khi hết giờ.

## Chuẩn từ vựng

HSK 2.0 là chuẩn chính (từ 2026-12-13), HSK 3.0 (2021) chỉ để tham khảo; xem [docs/HSK.md](docs/HSK.md). Từ điển game `src/data/vocab.json` ghi cả `hsk` (2.0) và `hsk30`, kiểm thử đối chiếu với danh sách nguồn.

## Nông trại, câu cá, thân thiết NPC (2026-12-18)

- **农场** (đảo K, cầu từ xóm tây V): 刘大叔 dạy 种 / 菜 / 浇水 rồi giao 3 việc (种菜 → 找四个鸡蛋 → 种西瓜). Mua hạt: 我要买两包西瓜种子. Đứng cạnh ô ruộng giữ T: 种菜 → 浇水 → chờ (rau 1 phút, dưa 2 phút thật) → 收菜. Chuồng gà 喂鸡 (2 鸡蛋), bò 牛奶 (1 杯), nghỉ 90 giây. Bán lại: 我想卖鸡蛋.
- **河边 câu cá**: 李师傅 bên sông dạy 钓鱼 / 鱼 / 条 / 拉, tặng 鱼竿 (hoặc mua 10 xu). Ở bờ sông, hồ rừng, hồ trên trời: giữ T nói 钓鱼, phao nổi; khi hiện 鱼上钩了 thì nói 拉 trong 5 giây → 小鱼 / 大鱼 / 金鱼 (60/30/10%). Kéo sớm hoặc muộn thì cá chạy.
- **Thân thiết 好感度**: chào mỗi ngày +1, xong việc +3, tặng quà 送你一个鸡蛋 +1/+3/+5 theo sở thích (mỗi ngày một lần). Bậc 陌生人 → 认识 (5) → 朋友 (15) → 好朋友 (30), hiện bằng tim cạnh tên NPC. Tới 朋友, 王奶奶 / 刘大叔 / 李师傅 nhờ một việc riêng (tặng 西瓜 / 大鱼 / 两杯牛奶) có thưởng.
- **Chấm phát âm** (src/nlu/pronounce.ts): khi nhắc lại từ mới bằng micro, so từng âm tiết câu mẫu với chữ máy nghe được (có thanh): đúng / sai thanh / gần đúng (phụ âm, vần) / sai / thiếu, điểm 0–100. Đây là ước lượng từ chữ máy nhận ra, không phải phân tích sóng âm.
- **Giảm dần tiếng Việt**: theo cấp HSK đang học: HSK 1–2 hiện pinyin + nghĩa; HSK 3 ẩn nghĩa (nút Xem nghĩa); HSK 4+ chỉ chữ Hán. Cài đặt "luôn hiện" thắng.

## Giới hạn hiện tại

- Va chạm là va chạm cơ bản (hộp/tròn trên mặt phẳng, cầu dốc tuyến tính), chưa dùng engine vật lý.
- Hiểu câu vẫn so pinyin bỏ qua thanh điệu ("nói để người ta hiểu"); chấm phát âm chỉ dựa trên chữ máy nhận được, không có mô hình âm học.
- Chưa có Supabase; `supabase/migrations/0001_init.sql` chỉ là bản nháp. Tiến độ lưu ở localStorage.
