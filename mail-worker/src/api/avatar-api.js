import app from '../hono/hono';
import avatarService from '../service/avatar-service';

app.get('/avatar', async (c) => {
	return avatarService.fetchBrandIcon(c);
});
