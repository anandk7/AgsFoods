/*****************************************************
 * Health.gs
 *****************************************************/

function getHealth() {

  return {

    apiVersion: "2.0.0",

    generatedAt: formatDate(new Date()),

    cache: cacheStatus(),

    status: "Healthy"

  };

}