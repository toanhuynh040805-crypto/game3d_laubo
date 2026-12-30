# Nhà Gỗ • Ca tối

[Chơi trực tuyến](https://nha-go-ca-toi.onrender.com) · [Bản Android và iOS Simulator trên Actions](https://github.com/toanhuynh040805-crypto/game3d_laubo/actions/workflows/mobile.yml)

Chơi chung trên Internet bằng cách mở cùng link ở tất cả thiết bị, một người tạo phòng và gửi mã cho những người còn lại. Hướng dẫn cùng Wi-Fi bên dưới áp dụng khi chạy trên máy cá nhân.

Game 3D một người chơi mô phỏng ca tối từ 17:00 đến tối đa 23:30. Chọn ca Làm quen (5 trong 9 nhóm), Ca tối (10 trong 15) hoặc Cao điểm (16 trong 22). Có 28 bàn và 11 nhân vật. Phần thời gian mô phỏng tác động tới lượt khách, bếp, nước và độ hài lòng.

## Chạy bằng VS Code

Cài Node.js 22. Mở Terminal tại thư mục có package.json.

```sh
npm ci
npm run dev
```

- Máy tính mở http://localhost:5173
- Điện thoại Android, iPhone hoặc iPad dùng chung Wi-Fi với máy tính. Trên Windows chạy ipconfig trong terminal khác, tìm IPv4 của Wi-Fi. Ví dụ nếu là 192.168.1.12 thì mở http://192.168.1.12:5173 trên Chrome hoặc Safari. Cho phép Node trên mạng riêng nếu Windows hỏi. Giữ máy tính chạy. Dùng trình duyệt mới hỗ trợ WebGL 2 và import maps. Không mở index.html bằng cách nhấp đúp.
- Máy chủ chỉ dùng thử trong mạng nội bộ. Không cần cài ứng dụng trên điện thoại.

## Chơi

Vuốt trên nhân vật để xoay. Chọn ‹ › để đổi người. Nút Cận mặt để xem đầu 3D. Vào ca, kéo cần trái để đi và vuốt cảnh để nhìn quanh. Nút vàng đi đến việc đang chọn, nhấn lại khi đến nơi để thao tác. Công việc cho chọn bàn khác. Trên máy tính dùng WASD, kéo chuột, E và phím mũi tên trái phải. Nút ×1 chuyển tốc độ 1/2/4. Tạm dừng để xem kết quả hoặc về menu. Tự lưu một ca trên trình duyệt hiện tại.

- Quản lý có thể làm mọi việc hoặc phân công từ xa. Mở Công việc để chọn việc khác trong lúc chờ.
- NV08–10 nhận đơn và thu tiền, chọn đúng hai món khách gọi. Số lượng nhập tự động. Sau khi chọn tiền mặt hoặc chuyển khoản, đến thu ngân xác nhận. Thanh toán chỉ mô phỏng.
- NV11–15 lấy món ở bếp, giao đúng bàn và dọn. NV16 soạn đúng nước, NV17 bưng nước. Máy hỗ trợ việc ngoài vai đang chơi. Vị trí ban đầu theo khu vực, khi thiếu người có thể hỗ trợ chéo.
- Chờ lâu khách có thể bỏ về. Hết ca xem điểm, mức hài lòng và doanh thu. Có thể tăng tốc khi chờ bếp.

## Phát triển

Chạy npm run check để kiểm tra dữ liệu 3D và logic. src/roster.js chứa tên, chiều cao, vị trí. src/character.js tinh chỉnh hình thể. src/view.js dựng cảnh Three.js và diễn hoạt. src/navigation.js tìm đường. src/game.js điều khiển ca. src/main.js xử lý tương tác. src/layout.js chứa giá giả lập và vị trí ước lượng.

Mô hình V06 đã gồm đầu 3D cách điệu. Muốn chỉnh sâu trong Blender, chạy node scripts/export.mjs để ghép các khối nén thành world.glb. Không commit file xuất trùng lặp. Mô hình và giá món chỉ phục vụ game.

## Bản 0.2

- Nút phía trên Vào ca để đổi độ khó. Bàn, món và nhóm VIP được chọn lại mỗi ca. Thu tiền trong 78 phút trò chơi tính từ khi nhóm vào quán để tăng chuỗi và tiền boa. Tiền boa được thống kê riêng. Kỷ lục điểm lưu theo vai và chế độ trên thiết bị.
- Nút Sơ đồ để chọn việc theo bàn. Hỗ trợ để ưu tiên bếp và nước hoặc kéo dài thời gian chờ. Có ba quyết định trong ca ở phút 57, 136 và 220. Tạm dừng để xem nhật ký và thay đổi độ phân giải.
- Tạo ánh sáng, bóng tiếp xúc, vân gỗ và hơi nóng trong src/lighting.js. Luật thử thách trong src/challenge.js. Hình học gốc giữ nguyên, bổ sung chi tiết áo khi chạy.

## Bản 0.3 • Ca mưa & chơi chung

### Chơi chung từ 2 đến 4 thiết bị

1. Một máy chạy npm run dev. Dùng Wi-Fi riêng đáng tin cậy và truy cập địa chỉ IP máy chủ như phần trên. Mọi người cần mở cùng máy chủ.
2. Ở màn hình chọn người, chọn độ khó, nhấn **Chơi chung → Tạo phòng**. Bạn bè chọn nhân vật, bấm **Chơi chung**, nhập mã sáu số rồi **Vào phòng**. Nhân vật trùng được đổi tự động.
3. Bấm **Mời bạn** để sao chép link kèm mã. Trên điện thoại khác, mở link rồi bấm **Vào phòng**. Khi dùng mạng khác nhau, hãy tạo phòng trên https://nha-go-ca-toi.onrender.com. Địa chỉ localhost chỉ dùng trên máy chạy game.
4. Chủ phòng bấm **Mở ca**. Mỗi người dùng **Công việc** và nút vàng theo vai giống chơi đơn. NV16 soạn trước khi NV17 nhận khay nếu cả hai cùng chơi. Khi không có quản lý, máy hỗ trợ các việc thiếu người. Chủ phòng quyết định sự kiện. Phòng dùng thời gian chung, mở menu vẫn chạy ca.
5. Nhấn mã trên màn chơi để mời thêm người. Thoát bằng **Ⅱ → Rời phòng**. Mất mạng dưới 3 phút có thể kết nối lại trong cùng thẻ. Khi phòng trống do mọi người rời hoặc máy chủ khởi động lại, cần tạo phòng mới.

### Sơ đồ và khách hàng

- Quản lý vào **Sơ đồ → Chỉnh sơ đồ**, chọn vị trí, nhập tên như “VIP 2”, “Hiên trái” hoặc “A03” (tối đa 24 ký tự). Tên đã có sẽ đổi chỗ với bàn đang chọn. Số ban đầu không có tiền tố. Mã T01–T28 chỉ dùng nội bộ. Đóng bàn trống để thay đổi số bàn phục vụ, giữ ít nhất một bàn sảnh. 28 vị trí đồ gỗ cố định. Sơ đồ chơi đơn lưu trên máy, sơ đồ phòng chỉ áp dụng trong ca chung.
- Dùng **Hành động** khi đang chơi. Mỗi khách có tính cách và tâm trạng riêng. Chạm bàn có dấu ! để đi đến, bấm **Phản ánh**, đối chiếu chứng cứ rồi phản hồi người đại diện. Đúng cách +25, sai −10, khiêu khích hoặc cười chê −25, đánh khách −50. Điểm ứng xử cá nhân có thể âm. Mỗi phản ánh chỉ tính một lần. Cảnh phản ứng chọn khách đang ngồi gần nhất, chuyển góc máy cận và trả điều khiển sau động tác.

### Chơi đơn

- **Quán** hiển thị tồn kho, tổng chi nhập, lương và lãi tiền mặt của ca. Kho mở đầu gồm 10 phần món và 32 ly. Thiếu hàng sẽ nhập gấp và cộng phí. Mỗi lần đào tạo chỉ có tác dụng trong ca, tối đa 3 bậc. NV13–15 là nhân viên tăng cường có thể thuê, trừ người đang chơi. Lương tự trừ vào chi phí.
- Đứng gần bàn và chọn **Trò chuyện** để trả lời khách một lần mỗi nhóm. Trả lời phù hợp được 15 điểm. Hỗ trợ âm thanh trình duyệt, có thể tắt trong menu tạm dừng.
- Mưa từ 18:15 đến 19:45 theo đồng hồ mô phỏng. Khách ở hiên chuyển sang bàn trong nhà còn trống nếu có, giữ lại đơn, khay và thanh toán. Xem nhật ký để biết bàn mới.
- Dữ liệu kinh tế là giả lập. Bản 0.4 bổ sung sổ kinh doanh cục bộ.

## 0.4 · Sự nghiệp và bản di động

- Nhấn nút **Ngày** trên màn chọn người để xem quỹ và lịch sử 30 ngày. Vốn ban đầu 3 triệu đồng. Tồn kho và đào tạo được giữ sau mỗi lần kết ca, còn lương và tuyển tăng cường tính lại mỗi ngày. Dữ liệu nằm trong bộ nhớ trình duyệt hoặc ứng dụng, không đồng bộ giữa máy. Chơi chung có ca riêng.
- Khi chủ phòng mở ca, kéo cần hoặc dùng WASD, vuốt để xoay. Máy chủ kiểm tra vận tốc và đồ vật cản đường. Chọn việc để tự đi tới, chạm nút vàng tại nơi làm việc để thực hiện.
- Web dùng cùng máy chủ Node. Với Internet dùng HTTPS, một tiến trình duy nhất, lệnh build npm ci và khởi động npm start. Phòng tạm thời mất khi máy chủ khởi động lại. Không dùng mã phòng để chia sẻ thông tin cá nhân.
- Node 22 và npm ci. npm run mobile tạo gói web trong www. npm run android tạo và đồng bộ dự án Android, mở thư mục android bằng Android Studio, dùng JDK 21, Android SDK 35. Trên Windows chạy cd android rồi .\gradlew.bat assembleDebug. APK ở app/build/outputs/apk/debug/app-debug.apk.
- Trên Mac có Xcode và CocoaPods, npm run ios rồi npx cap open ios. Chọn Apple Development Team và thiết bị trước khi Run. Bản simulator không thể cài trực tiếp lên iPhone. Không thêm khóa ký ứng dụng vào Git.
- Chơi đơn trong bản cài dùng nội dung đóng gói sẵn. Chơi chung trong bản cài cần URL HTTPS máy chủ game ở hộp Chơi chung.

### Phản ánh và phản ứng của khách

- Bấm bàn có dấu ! rồi đến gần, chọn **Phản ánh**. Đọc lời khách và phần quan sát. Có 8 câu trêu, 8 yêu cầu lạ, 4 nhầm lẫn, 6 lời phàn nàn theo bước phục vụ và trường hợp ghi sai đơn.
- Chọn câu đáp theo tình huống khi khách đùa hoặc đưa yêu cầu lạ. Đối chiếu khi khách nhầm và xin lỗi nếu quán sai. Trong mỗi ca, từng nhóm câu ngẫu nhiên được rút hết trước khi lặp.
- Nếu khách phản ánh đúng mà nhân viên đánh khách, khách có thể đẩy lại hoặc gạt tay tùy tính cách. Máy chủ chọn kết quả cho cả phòng. Hành vi đánh khách trừ 50 điểm một lần, kể cả khi khách không phản đòn. Lùi lại là chuyển động trong cảnh cận, không thay đổi vị trí điều khiển sau cảnh.

### Phục vụ và khách mua mang về

- **Hành động → Xem menu** hiển thị hai mặt thực đơn theo nhóm. Tại bàn, chọn **Đưa menu** trước khi nhận order. Nhân viên phục vụ cũng có thể đưa qua **Trò chuyện**. Món thêm đi kèm theo phiếu, cộng vào hóa đơn. Các phần cùng tên khác giá được phân biệt theo giá niêm yết.
- Sau khi chế biến, nhân viên bếp đẩy xe ra **Bàn ra món** cạnh quầy thu ngân. Đợi xe đến rồi nhận khay, giao đúng bàn. Quầy nước vẫn xử lý riêng.
- Từ 17:19 có khách mua mang về tại thu ngân. Chọn **Công việc → Mang về**, nhận đơn, chuyển món và nước về thu ngân, xác nhận thanh toán để giao túi. Mỗi lúc tiếp một đơn mang về. Doanh thu cộng chung và thống kê riêng, không tính vào mục tiêu số nhóm ăn tại bàn.
- **Hành động → Hối đồng nghiệp** khi cách nhau tối đa 1,9 m. Vỗ vai hoặc thúc nhẹ để rút ngắn công việc đang được phân công hoặc tăng tốc di chuyển cho đồng đội. Thời gian chờ 8 giây ở tốc độ ×1. Hiệu ứng chạm có tia sáng, âm thanh ngắn, dùng chung thiết lập âm thanh của game.
