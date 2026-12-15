export function ErrorFallback({ message }: { message: string }) {
  return (
    <div className="card error" role="alert">
      <h2>Không hiển thị được bảng theo dõi</h2>
      <p>{message}</p>
      <button type="button" onClick={() => window.location.reload()}>
        Tải lại trang
      </button>
    </div>
  );
}