module.exports = {
  apps: [{
    name: 'location-voting-app',
    script: 'npm',
    args: 'start',
    cwd: '/home/ubuntu/location-voting-app',
    instances: 1,
    autorestart: true,
    watch: false,
    max_memory_restart: '1G',
    env: {
      NODE_ENV: 'production',
      PORT: 3000,
      HOSTNAME: '127.0.0.1'
    }
  }]
};

