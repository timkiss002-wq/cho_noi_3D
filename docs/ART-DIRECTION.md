# Chợ Nói – Định hướng mỹ thuật môi trường

## Bản sắc thị giác

- **Chủ đề:** làng cổ Trung Hoa giữa quần thể cột đá vôi lơ lửng trong biển mây. Cảnh quan lấy cảm hứng từ núi Trương Gia Giới (cảnh quan có thật ở Hồ Nam). Không chép nhân vật, sinh vật, địa danh hay mô hình của phim nào.
- **Bảng màu ban ngày:** trời xanh ngọc nhạt (zenith `#386fb8` → chân trời `#a9c6cc`), nắng sớm vàng kem `#ffe3b8`, sương xanh xám `#a9c6cc`.
- **Vật liệu:** đá vôi `#a39a86`/`#5e5a4c`, rêu `#55703f`, ngói xám xanh, cột son `#9b2c22`, gỗ khung `#4a2c1a`, vàng trang trí `#c9a24a`.
- **Ánh sáng:** nắng ấm cho làng, đèn lồng đỏ cam ở phố, xanh lam/tím phát sáng cho rừng (giai đoạn 2).

## Ba lớp không gian

| Lớp | Thành phần | Tệp |
|---|---|---|
| Xa | 3 vòng cột đá vôi có cây trên đỉnh, đảo đá treo có dây leo, biển mây, trời | `Karst.tsx`, `Atmosphere.tsx` |
| Giữa | Đảo chơi được, nhà gỗ mái cong, cổng 牌坊, cầu, sông, thác | `ChineseBuildings.tsx`, `FloatingIslands.tsx`, `StoneBridges.tsx` |
| Gần | Cỏ lay gió, bụi cây, đá rêu, hoa, cây thuốc hái được; rừng: dương xỉ, nấm tím, ao, thác nhỏ | `Vegetation.tsx`, `ForestFlora.tsx`, `AncientTree.tsx`, `Gatherables.tsx` |

## Quy trình tài sản (asset pipeline)

- Hiện tại **toàn bộ mô hình môi trường dựng bằng code** (hình học three.js + kết cấu vẽ bằng canvas ở `textures.ts`). Không có tệp ảnh hay mô hình nào phải mua hay xin giấy phép.
- Mô hình nhân vật duy nhất từ ngoài: RobotExpressive (Quaternius, CC0).
- Máy làm việc không có Blender và không tải được thư viện mô hình ngoài (mạng chỉ cho GitHub/npm), nên chưa dùng GLB.
- **Tài sản còn thiếu (nếu muốn đẹp hơn nữa):** cây cổ thụ GLB, cổng làng điêu khắc, mô hình hổ/sói có hoạt ảnh, kết cấu PBR thật cho ngói và đá. Nguồn gợi ý có giấy phép CC0: Quaternius, Kenney, Poly Haven. Khi thêm, đặt ở `src/assets/models/<khu>/<tên>.glb` và `src/assets/textures/<loại>/`.

## Hiệu năng

- Cỏ, bụi, đá: `InstancedMesh` (mỗi loại một lần vẽ).
- Cột đá xa: gộp thành một khối hình học mỗi vòng, tự pha màu sương (không dùng fog chung).
- Mây: sprite dùng chung một kết cấu.
- Ba mức đồ họa `src/settings/quality.ts` điều chỉnh số lượng cỏ, bụi, đá, mây, hạt, bóng đổ, bloom.

## Tiến độ theo giai đoạn

| Giai đoạn | Nội dung | Trạng thái |
|---|---|---|
| 1 | Làng: trời, nền núi đá, nhà mái cong, 牌坊 新手村, đá lát, lối đất, xóm tây (村长家, 练武场 với 木桩 đánh được), bụi cây, đá rêu | Xong bản đầu |
| 2 | 发光森林: cây cổ thụ thủ tục (rễ bạnh, tán xanh ngọc, dây leo phát sáng, 3 lần vẽ/cây), cây rừng phát sáng thay thông/đào trên E/F, dương xỉ và nấm tím instanced, ao sen + vách đá có thác, khúc gỗ mục, đèn điểm lạnh, ánh sáng/sương chuyển lạnh khi vào rừng (`forestMood`); đồ hái mới 蓝色的蘑菇, 发光的花, 灵芝 (hiếm, rừng sâu) có lấp lánh vàng để phân biệt với cây trang trí; 2 việc mới của 王奶奶 | Xong bản đầu |
| 3 | Khu NPC có đồ nghề riêng và việc làm được: 药店 (tủ 百子柜 中药, giàn phơi thuốc, chum, hồ lô; 陈医生 mua cây thuốc giá cao, 请帮我做药水 đổi 2 黄色的草药 lấy 1 药水), 铁匠铺 (ống khói có khói, bễ, thùng tôi kiếm, than), 客栈 (cờ 酒, ống khói), 村长家 (đôi sư tử đá); biển mới đọc được nghĩa. Chưa làm nội thất đi vào được | Xong bản đầu |
| 4 | Ngày đêm theo giờ game (1 phút = 1 giờ): mặt trời đi qua trời, hoàng hôn cam tím, đêm có sao và trăng, đèn lồng sáng hơn; thời tiết theo ngày (晴天 / 阴天 / 下雨, ngày đầu luôn nắng), mưa 9–17 h có vệt mưa, sương dày, gió mạnh làm cỏ lay mạnh; cỏ/nước/thác tối theo đêm (`dayU`); HUD ghi giờ + thời tiết bằng chữ Hán; hỏi dân làng 现在几点 / 今天天气怎么样 | Xong bản đầu |
| 5 | 3 khu bí mật có rương báu mở bằng giọng nói (打开), mỗi rương mở một lần, cho xu/药水/灵芝 và dạy một từ (发现, 古代, 秘密): hang đá pha lê ở rừng sâu F, phế tích 古庙 có cột gãy và bia đá ở 山谷 C, góc sau tháp ở B có đèn đá 石灯; hỏi đường 山洞在哪儿 / 古庙在哪儿. Sửa lỗi cột đá nền đâm xuyên đảo F (`clearRadius`) | Xong bản đầu |
| 6 | Gộp lưới tĩnh `StaticMerge` (mesh cùng vật liệu trong ô 24 m ghép làm một, giữ culling theo ô, tự gộp lại khi cầu mở/rương mở; nhánh chuyển động đánh dấu `userData.anim`, tán cây đung đưa gộp riêng bên trong), bể đèn điểm `LightPool` (cao 4 / vừa 3 / thấp 2 đèn gán cho điểm sáng gần nhất, mờ dần 22–40 m) thay 9 đèn rải rác + 10 đèn bật tắt của rơi đồ/cầu lửa (hết biên dịch lại shader giữa trận), ẩn chỗ hái > 34 m và NPC > 40 m. Draw call mức cao: làng 1724 → 918, rừng 963 → 565, rừng sâu 331 → 230; mức thấp làng 591 | Xong bản đầu |

## Thực vật rừng: phân loại

| Loại | Vai trò | Nhận biết |
|---|---|---|
| 草 | hái được (làng) | bụi lá nhọn xanh tươi |
| 黄色的草药 | hái được (làng) | lá đậm, chùm hoa vàng |
| 蓝色的花 | hái được (làng) | hoa 5 cánh lam, nhụy trắng |
| 蓝色的蘑菇 | hái được (rừng E) | 3 mũ nấm lam đậm, viền dưới sáng xanh |
| 发光的花 | hái được (rừng E/F, cạnh ao) | thân cao, hoa chuông xanh ngọc phát sáng |
| 灵芝 | hái được, hiếm, 12 xu (rừng sâu F) | gốc gỗ, tán quạt đỏ nâu viền vàng |
| nấm tím, dương xỉ, cây bóng đèn, dây leo | chỉ trang trí | không có hạt lấp lánh vàng |

Mọi chỗ hái được có 3 đốm lấp lánh vàng bay vòng, nên người chơi phân biệt được với cây trang trí.

## Huỳnh Quang (2026-12-18)
Lớp phát quang sinh học (thiết kế riêng, không dùng tài sản phim nào): bảng màu HDR `BIO_COLORS` trong `src/environments/Bioluminescence.tsx` (lam ngọc, ngọc bích, tím, hồng sen). Mọi shader phát quang đọc `glowU` (shared.ts): ~0.35 ban ngày, ~1.1+ ban đêm hoặc trong rừng; `playerU` cho hiệu ứng cây sáng lên khi đi ngang. Số lượng theo mức đồ họa: `fronds/bells/moss/spores/vines/steps` trong `src/settings/quality.ts`. Giao diện: token `--lm-*` trong `src/ui/theme-lumen.css`.

## Trời bay (2026-12-18)
Lớp xa giữa: đảo bay trang trí (`Skyland.tsx`, `makeIslets` tránh đảo chơi được và cây mẹ; test trong `skyland.test.ts`), biển mây y=-22, cây mẹ `MOTHER_TREE` (6,-6,-92) cao 72 m là mốc nhìn thấy từ làng. Lớp sinh vật: `SkyJellies.tsx` ("đèn mây", 1 draw call, chuyển động trên GPU). Sợi sáng dùng `GlowStrands` với `base` thấp cho rèm dài để không thành "mưa". Số lượng: `islets/driftRocks/fans/coils/motherStrands/jellies` trong quality.ts. Instanced mesh phải đặt ma trận theo `done.current === geo` (không dùng cờ boolean) vì useMemo có thể dựng lại geometry.
