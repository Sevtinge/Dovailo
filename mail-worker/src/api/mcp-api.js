import app from '../hono/hono';
import result from '../model/result';
import userContext from '../security/user-context';
import mcpService from '../service/mcp-service';

// Authenticated user endpoints for managing personal MCP tokens (under /my/* -> JWT protected)
app.get('/my/mcpTokens', async (c) => {
	const list = await mcpService.listTokens(c, userContext.getUserId(c));
	return c.json(result.ok(list));
});

app.post('/my/mcpTokens', async (c) => {
	const data = await mcpService.createToken(c, await c.req.json(), userContext.getUserId(c));
	return c.json(result.ok(data));
});

app.delete('/my/mcpTokens', async (c) => {
	const tokenId = c.req.query('tokenId');
	await mcpService.deleteToken(c, tokenId, userContext.getUserId(c));
	return c.json(result.ok());
});

app.get('/my/mcpAuditConfig', async (c) => {
	const data = await mcpService.getAuditConfig(c, userContext.getUserId(c));
	return c.json(result.ok(data));
});

app.put('/my/mcpAuditConfig', async (c) => {
	const body = await c.req.json();
	const data = await mcpService.setAuditConfig(c, Boolean(body?.enabled), userContext.getUserId(c));
	return c.json(result.ok(data));
});

app.get('/my/mcpAuditLogs', async (c) => {
	const data = await mcpService.listAuditLogs(c, c.req.query(), userContext.getUserId(c));
	return c.json(result.ok(data));
});

app.delete('/my/mcpAuditLogs', async (c) => {
	await mcpService.clearAuditLogs(c, userContext.getUserId(c));
	return c.json(result.ok());
});

// Public Remote MCP Streamable HTTP endpoint (Bearer token auth)
app.post('/mcp', async (c) => {
	const userRow = await mcpService.authenticate(c);
	if (!userRow) {
		return c.json(
			{
				jsonrpc: '2.0',
				id: null,
				error: { code: -32001, message: 'Unauthorized: missing or invalid MCP Bearer token' }
			},
			401
		);
	}

	let body;
	try {
		body = await c.req.json();
	} catch {
		return c.json(
			{
				jsonrpc: '2.0',
				id: null,
				error: { code: -32700, message: 'Parse error: invalid JSON' }
			},
			400
		);
	}

	if (Array.isArray(body)) {
		const responses = [];
		for (const item of body) {
			const res = await mcpService.handleJsonRpc(c, item, userRow);
			if (res) responses.push(res);
		}
		if (!responses.length) return c.body(null, 202);
		return c.json(responses);
	}

	const response = await mcpService.handleJsonRpc(c, body, userRow);
	if (!response) {
		return c.body(null, 202);
	}
	return c.json(response);
});

app.get('/mcp', (c) => {
	return c.json(
		{
			name: 'dovailo-mcp',
			transport: 'streamable-http',
			message: 'Send JSON-RPC 2.0 POST requests with Authorization: Bearer <token>'
		},
		405
	);
});

app.delete('/mcp', (c) => {
	return c.body(null, 204);
});
