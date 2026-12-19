export default function PageContainer({ as = "div", className = "", children }) {
  const Tag = as;
  return (
    <Tag
      className={["mx-auto w-full max-w-[1400px] space-y-5", className]
        .filter(Boolean)
        .join(" ")}
    >
      {children}
    </Tag>
  );
}
