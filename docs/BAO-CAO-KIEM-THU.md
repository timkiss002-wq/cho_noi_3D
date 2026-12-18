# Báo cáo kiểm thử Chợ Nói · 2026-12-18

Phiên làm việc tự động "hoàn thiện toàn bộ dự án". Báo cáo này chỉ ghi những gì đã chạy và nhìn thấy kết quả; chỗ nào chưa kiểm được thì ghi rõ.

## 1. Cách kiểm thử

| Loại | Công cụ | Kết quả |
|---|---|---|
| Kiểm thử tự động | `npx vitest run` | **498/498 đạt** (đầu phiên 448; thêm 50 test mới) |
| Kiểu dữ liệu | `npx tsc --noEmit` | 0 lỗi |
| Bản build | `npm run build` (Vite 8) | build được, 9 tệp JS |
| Chạy thật trong trình duyệt | Playwright + Chromium headless (SwiftShader), `vite preview`, `?debug`, micro giả lập (`scripts/e2e/`) | 4 kịch bản chạy hết, **0 lỗi console / pageerror** |

Micro giả lập: thay `SpeechRecognition` bằng lớp giả trả về câu cho trước, để kiểm luồng "nói → hiểu → phản hồi". **Không kiểm được nhận giọng thật** (máy chủ không có micro). Nhận giọng thật đã được kiểm ở các phiên trước bằng trang 🎙 Thử giọng (`#thu-giong`).

## 2. Tính năng mới trong phiên này và bằng chứng

| Tính năng | Test tự động | Chạy trong trình duyệt |
|---|---|---|
| Nhiệm vụ 王奶奶 đúng kịch bản: 你好！你能帮我找五棵草吗？ → 好的 → quay lại bà hỏi 你找到草了吗？ → 找到了 → 太好了！给你十二个金币。 | `jobs.test.ts` | Đạt: xu 10 → 22, câu thoại khớp từng chữ |
| Việc 2 nhiều món: 请帮我找黄色的草药和蓝色的花 (3 + 2), thiếu món nào bà nói món đó | `jobs.test.ts` | Đạt: bà giao việc 2 đúng câu |
| Đảo nông trại 农场 (đảo K, cầu VK): 6 ô ruộng, rào, chuồng gà + 4 con gà đi lại, bò, giếng, rơm, bù nhìn, nhà 农家, biển 农场/菜地 | `farm.test.ts` (ô ruộng, chuồng, bò nằm trên mặt đảo; cầu VK tồn tại) | Đạt: ảnh `screens/farm-ripe.png`, `farm-cow.png` |
| Trồng trọt bằng giọng: 种菜/种西瓜 → 浇水 → chờ → 收; 喂鸡 → 2 鸡蛋; 牛奶 → 1 杯; thời gian nghỉ | `farm.test.ts` | Đạt: túi có 菜×2, 西瓜×1, 鸡蛋×2, 牛奶×1 |
| NPC 刘大叔: dạy 种/菜/浇水, tặng 2 gói hạt, 3 nhiệm vụ nối nhau; mua hạt 我要买两包西瓜种子 (đọc số lượng), bán nông sản, hỏi giá | `farm.test.ts` (trader) | Đạt: xu 10 → 2 sau mua, nộp việc +12 xu |
| Câu cá ở 河边, hồ rừng, hồ trời: 钓鱼 → phao → 鱼上钩了 → nói 拉 trong 5 giây; kéo sớm/muộn cá chạy; 小鱼/大鱼/金鱼 | `farm.test.ts` (fishing, spots) | Đạt: phao + vòng sóng, câu được 大鱼 / 小鱼, kéo sớm → cá chạy. Ảnh `fish-bite.png` |
| NPC 李师傅: dạy 钓鱼/鱼/条/拉, tặng 鱼竿, nhiệm vụ 钓三条鱼, mua cá | `missions.test.ts` (dữ liệu) | Đạt: nhận việc, túi có 鱼竿 |
| Độ thân thiết 好感度: chào mỗi ngày +1, xong việc +3, 送你… +1/+3/+5, bậc 陌生人→认识→朋友→好朋友, tim cạnh tên | `farm.test.ts` (friendship) | Đạt: 刘大叔 1 → 5 (chào + nhiệm vụ + quà) |
| Nhiệm vụ quan hệ: tới 朋友 NPC nhờ tặng 西瓜 / 大鱼 / 两杯牛奶, có thưởng | `farm.test.ts` | Chỉ test tự động (cần 15 điểm thân thiết, chưa chơi tới trong trình duyệt) |
| Chấm phát âm theo âm tiết (đúng / sai thanh / gần đúng / sai / thiếu, điểm 0–100), dùng pinyin từ điển cho chữ đa âm (种 zhòng) | `pronounce.test.ts` (9 test) | Đạt: nói 中 cho 种 → 60/100 "Sai thanh: cần zhòng (thanh 4), máy nghe zhōng (thanh 1)". Ảnh `pron-card.png` |
| Giảm dần tiếng Việt theo cấp HSK đang học (1–2 đủ, 3 ẩn nghĩa, 4+ chỉ chữ Hán), nút Xem nghĩa, ô Pinyin | `assist.test.ts` | Đạt: người học HSK 4 không thấy pinyin/nghĩa. Ảnh `hsk4-assist.png` |
| Ô gõ lệnh ngoài hội thoại (Enter) thay cho micro | — | Đạt: gõ 药店在哪儿？ → 药店在你前面，不远。 |
| Hỏi đường tới 农场 / 河边 / 集市 | dữ liệu places | Chưa chạy riêng trong trình duyệt |
| Camera lúc vào game không còn bị biển cổng 新手村 che nhân vật (điểm xuất phát dời vào phố, hộp chắn chỉ dành cho camera) | test điểm xuất phát | Đạt: ảnh `spawn-view.png` |

Ảnh chụp nằm ở thư mục dự án `cho-noi/screens/` (không đưa vào repo cho nhẹ).

## 3. Tối ưu

| Việc | Trước | Sau |
|---|---|---|
| Gói JS | 1 tệp 3,64 MB (gzip ~1,13 MB) | 9 tệp; mã game 453 KB; three 793 KB, r3f 398 KB, react 207 KB, pinyin 287 KB, dữ liệu HSK 884 KB, mô hình robot 619 KB (tải động) |
| Lợi ích | trình duyệt phải tải lại cả 3,6 MB khi sửa một dòng mã | thư viện và dữ liệu HSK được cache riêng; các tệp tải song song |
| Nông trại | — | phần tĩnh gộp lưới (StaticMerge); gà chỉ cập nhật khi người chơi trong 40 m; mức đồ họa Thấp chỉ 2 con gà |

**Chưa đo được FPS thật**: máy kiểm thử chỉ có GPU giả lập SwiftShader (~2–4 khung hình/giây ở mọi cảnh), con số đó không phản ánh máy người dùng. Lần đo draw call trước (2026-12-13) là 918 ở làng.

## 4. Lỗi đã biết, chưa làm

- Nhận giọng thật phụ thuộc trình duyệt: Chrome/Edge có Web Speech API; Firefox không có → dùng ô gõ chữ.
- Chấm phát âm chỉ dựa trên chữ máy nghe được, không phải mô hình âm học. Khi máy tự sửa thành đúng chữ, lỗi thanh nhỏ sẽ không bị bắt.
- Thẻ "Mục tiêu" trên HUD vẫn ưu tiên việc "Chợ sáng" kể cả khi đang làm việc ở nông trại (xem đủ ở sổ J).
- Gà, bò, cây trồng là mô hình dựng bằng khối (low-poly), chưa có mô hình nghệ sĩ.
- Cây trồng lớn theo giờ thật (rau 1 phút, dưa 2 phút), chưa gắn với ngày/đêm trong game.
- Nhiệm vụ quan hệ mới có ở 3 NPC; 5 NPC khác chỉ có sở thích quà.
- Nhiều nhiệm vụ cũ dùng từ trên cấp HSK của người mới (消灭 HSK 5, 朵 HSK 4), ghi từ phiên trước, chưa sửa.
- Giáo trình HSK 2.0 giai đoạn 2–5 (bài thi lên cấp có giao diện, viết nét, HSK 5–6) chưa làm.
- Vùng 野外 dùng đảo 山谷 (C) hiện có; chưa có đảo hoang dã riêng.

## 5. Ưu tiên tiếp theo

1. Bài thi lên cấp HSK có giao diện (nghe, đọc, nói) để mở khóa giảm tiếng Việt một cách tự nhiên.
2. Sửa từ vựng nhiệm vụ cũ cho khớp cấp HSK người chơi.
3. Đo FPS và draw call trên máy thật (Chrome + GPU) ở 3 mức đồ họa.
4. Nhiệm vụ hằng ngày ở nông trại / bờ sông trên bảng tin 公告栏.
5. Thêm nhiệm vụ quan hệ cho 张阿姨, 村长, 赵老师.

## 6. Chạy lại kiểm thử trình duyệt

```bash
npm run build && npx vite preview --port 4173 &
mkdir -p /tmp/pw && cd scripts/e2e
node farm.cjs   # nông trại: nhận việc, mua hạt, trồng, tưới, thu, gà, bò, nộp, tặng quà
node fish.cjs   # 王奶奶 theo kịch bản, câu cá, ô gõ lệnh, ẩn tiếng Việt ở HSK 4
node spawn.cjs  # góc camera lúc vào game
```
Ảnh ra ở `/tmp/pw/`.
