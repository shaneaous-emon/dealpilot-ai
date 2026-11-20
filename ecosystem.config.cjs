module.exports = {
  apps: [
    {
      name: "dealpilot-web",
      script: "npm",
      args: "run start",
      cwd: __dirname,
      env: {
        NODE_ENV: "production",
        PORT: 3000,
      },
      max_restarts: 10,
      restart_delay: 3000,
    },
    {
      name: "dealpilot-worker",
      script: "npm",
      args: "run worker",
      cwd: __dirname,
      env: {
        NODE_ENV: "production",
      },
      max_restarts: 10,
      restart_delay: 5000,
    },
  ],
};
