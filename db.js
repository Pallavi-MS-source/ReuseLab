// Run this file to create the ReuseLab database.
var mysql = require('mysql2');
var con = mysql.createConnection({
    host: "localhost",
    user: "root",
    password: "",
    port: 3306
});
con.connect(function(err) {
    if (err) throw err;
    con.query("CREATE DATABASE IF NOT EXISTS reuse", function(err) {
        if (err) throw err;
        console.log("ReuseLab database created successfully.");
        con.end();
    });
});
