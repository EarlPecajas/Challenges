module.exports = (req, res) => {
  if (req.method !== "POST") {
    res.writeHead(405, {
      Allow: "POST",
      "Cache-Control": "no-store",
      "Content-Type": "application/json; charset=utf-8",
    });
    res.end(JSON.stringify({ error: "Method not allowed." }));
    return;
  }

  const flag = process.env.SANTAS_UNTOUCHABLE_GIFT_FLAG;
  if (!flag || !flag.trim()) {
    console.error("SANTAS_UNTOUCHABLE_GIFT_FLAG is not configured.");
    res.writeHead(500, {
      "Cache-Control": "no-store",
      "Content-Type": "application/json; charset=utf-8",
    });
    res.end(JSON.stringify({ error: "Santa's gift is unavailable." }));
    return;
  }

  res.writeHead(200, {
    "Cache-Control": "no-store",
    "Content-Type": "application/json; charset=utf-8",
  });
  res.end(JSON.stringify({ flag }));
};
