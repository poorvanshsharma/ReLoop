const http = require("http");
const fs = require("fs");
const path = require("path");

const projectFolder = __dirname;
const dataFolder = path.join(projectFolder, "data");
const requestsFile = path.join(dataFolder, "requests.xml");
const partsFile = path.join(dataFolder, "parts.xml");
const port = 3000;

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".xml": "application/xml; charset=utf-8"
};

function sendJson(response, statusCode, data) {
  response.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8"
  });
  response.end(JSON.stringify(data));
}

function escapeXml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function readTag(xml, tagName) {
    const pattern = new RegExp("<" + tagName + ">(.*?)</" + tagName + ">");
  const match = xml.match(pattern);

  if (!match) {
    return "";
  }

  return match[1]
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&apos;", "'")
    .replaceAll("&amp;", "&");
}

function readParts() {
  if (!fs.existsSync(partsFile)) {
    return [];
  }

  const xml = fs.readFileSync(partsFile, "utf8");
   const partBlocks = xml.match(/<part>[\s\S]*?<\/part>/g) || [];

  return partBlocks.map((block) => ({
    id: readTag(block, "id"),
    deviceType: readTag(block, "deviceType"),
    deviceModel: readTag(block, "deviceModel"),
    partName: readTag(block, "partName"),
    condition: readTag(block, "condition"),
    compatibleModels: readTag(block, "compatibleModels"),
    price: Number(readTag(block, "price")),
    location: readTag(block, "location"),
    technician: readTag(block, "technician")
  }));
}
function readRequests() {
  if (!fs.existsSync(requestsFile)) {
    return [];
  }

  const xml = fs.readFileSync(requestsFile, "utf8");
  const requestBlocks = xml.match(/<request>[\s\S]*?<\/request>/g) || [];

  return requestBlocks.map((block) => ({
    id: readTag(block, "id"),
    deviceType: readTag(block, "deviceType"),
    deviceModel: readTag(block, "deviceModel"),
    issue: readTag(block, "issue"),
    photoData: readTag(block, "photoData"),
    customerChoice: readTag(block, "customerChoice"),
    inspectionPreference: readTag(block, "inspectionPreference"),
    area: readTag(block, "area"),
    receivedAt: readTag(block, "receivedAt")
  }));
}
function saveRequest(requestData) {
  const requestId = `REQ-${Date.now()}`;
  const receivedAt = new Date().toISOString();

  const requestXml = `
  <request>
    <id>${escapeXml(requestId)}</id>
    <deviceType>${escapeXml(requestData.deviceType)}</deviceType>
    <deviceModel>${escapeXml(requestData.deviceModel)}</deviceModel>
    <issue>${escapeXml(requestData.issue)}</issue>
    <photoData>${escapeXml(requestData.photoData || "")}</photoData>
    <customerChoice>${escapeXml(requestData.customerChoice)}</customerChoice>
    <inspectionPreference>${escapeXml(requestData.inspectionPreference)}</inspectionPreference>
    <area>${escapeXml(requestData.area)}</area>
    <receivedAt>${escapeXml(receivedAt)}</receivedAt>
  </request>`;

  const existingXml = fs.readFileSync(requestsFile, "utf8");
  const updatedXml = existingXml.replace(
    "</requests>",
    `${requestXml}\\n</requests>`
  );

  fs.writeFileSync(requestsFile, updatedXml, "utf8");

  return { id: requestId, receivedAt };
}
function savePart(partData) {
  const partId = `PART-${Date.now()}`;

  const partXml = `
  <part>
    <id>${escapeXml(partId)}</id>
    <deviceType>${escapeXml(partData.deviceType)}</deviceType>
    <deviceModel>${escapeXml(partData.deviceModel)}</deviceModel>
    <partName>${escapeXml(partData.partName)}</partName>
    <condition>${escapeXml(partData.condition)}</condition>
    <compatibleModels>${escapeXml(partData.compatibleModels)}</compatibleModels>
    <price>${escapeXml(partData.price)}</price>
    <location>${escapeXml(partData.location)}</location>
    <technician>${escapeXml(partData.technician)}</technician>
  </part>`;

  const existingXml = fs.readFileSync(partsFile, "utf8");
  const updatedXml = existingXml.replace(
    "</parts>",
    `${partXml}\\n</parts>`
  );

  fs.writeFileSync(partsFile, updatedXml, "utf8");

  return { id: partId };
}
function serveWebsiteFile(request, response) {
  const requestPath = new URL(request.url, `http://${request.headers.host}`).pathname;
  const requestedFile = requestPath === "/" ? "index.html" : requestPath.slice(1);
  const filePath = path.resolve(projectFolder, requestedFile);

  if (!filePath.startsWith(projectFolder + path.sep)) {
    response.writeHead(403);
    response.end("Forbidden");
    return;
  }

  fs.readFile(filePath, (error, fileContents) => {
    if (error) {
      response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      response.end("Page not found");
      return;
    }

    const fileType = path.extname(filePath);
    response.writeHead(200, {
      "Content-Type": mimeTypes[fileType] || "application/octet-stream"
    });
    response.end(fileContents);
  });
}

const server = http.createServer((request, response) => {
  const requestUrl = new URL(request.url, `http://${request.headers.host}`);

  if (request.method === "GET" && requestUrl.pathname === "/api/parts") {
    sendJson(response, 200, readParts());
    return;
  }
  if (request.method === "GET" && requestUrl.pathname === "/api/requests") {
  sendJson(response, 200, readRequests());
  return;
}
if (request.method === "POST" && requestUrl.pathname === "/api/parts") {
  let body = "";

  request.on("data", (chunk) => {
    body += chunk;

    if (body.length > 1600000) {
      request.destroy();
    }
  });

  request.on("end", () => {
    try {
      const partData = JSON.parse(body);
      const requiredFields = [
        "deviceType",
        "deviceModel",
        "partName",
        "condition",
        "compatibleModels",
        "price",
        "location",
        "technician"
      ];

      const hasMissingField = requiredFields.some(
        (field) => !String(partData[field] || "").trim()
      );
      const invalidPrice =
        !Number.isFinite(Number(partData.price)) || Number(partData.price) < 1;

      if (hasMissingField || invalidPrice) {
        sendJson(response, 400, {
          message: "Please complete all fields and enter a valid price."
        });
        return;
      }

      const savedPart = savePart(partData);

      sendJson(response, 201, {
        message: "Part listing added.",
        ...savedPart
      });
    } catch (error) {
      sendJson(response, 400, {
        message: "The part listing could not be read. Please try again."
      });
    }
  });

  return;
}
  if (request.method === "POST" && requestUrl.pathname === "/api/requests") {
    let body = "";

    request.on("data", (chunk) => {
      body += chunk;

      if (body.length > 1600000) {
        request.destroy();
      }
    });

    request.on("end", () => {
      try {
        const requestData = JSON.parse(body);
        const requiredFields = [
          "deviceType",
          "deviceModel",
          "issue",
          "customerChoice",
          "inspectionPreference",
          "area"
        ];

        const hasMissingField = requiredFields.some(
          (field) => !String(requestData[field] || "").trim()
        );

        if (hasMissingField) {
          sendJson(response, 400, {
            message: "Please complete all required fields."
          });
          return;
        }

        const savedRequest = saveRequest(requestData);

        sendJson(response, 201, {
          message: "Your request has been saved.",
          ...savedRequest
        });
      } catch (error) {
        sendJson(response, 400, {
          message: "The request could not be read. Please try again."
        });
      }
    });

    return;
  }

  if (request.method === "GET") {
    serveWebsiteFile(request, response);
    return;
  }

  response.writeHead(405, { "Content-Type": "text/plain; charset=utf-8" });
  response.end("Method not allowed");
});

server.listen(port, () => {
  console.log(`ReLoop is running at http://localhost:${port}`);
});