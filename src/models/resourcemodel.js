const db = require('../db');

async function findAllResources() {
  const [resources] = await db.query(
    `SELECT resource_id, resource_name, resource_type, location, is_active,
            created_at, description, capacity
     FROM resources`
  );
  return resources;
}

// Returns the new resource_id.
async function createResource({ resourceName, resourceType, location }) {
  const [result] = await db.query(
    'INSERT INTO resources (resource_name, resource_type, location) VALUES (?, ?, ?)',
    [resourceName, resourceType, location]
  );
  return result.insertId;
}

module.exports = { findAllResources, createResource };
