var mysql=require('mysql2');
var bcrypt=require('bcryptjs');
var con=mysql.createConnection({host:'localhost',user:'root',password:'',port:3306});
con.connect(function(err){
 if(err)throw err;
 con.query("CREATE DATABASE IF NOT EXISTS reuse",function(err){
  if(err)throw err;
  con.changeUser({database:'reuse'},function(err){
   if(err)throw err;
   var sqls=[
`CREATE TABLE IF NOT EXISTS users(user_id INT AUTO_INCREMENT PRIMARY KEY,name VARCHAR(100) NOT NULL,email VARCHAR(120) NOT NULL UNIQUE,password VARCHAR(255) NOT NULL,role VARCHAR(20) DEFAULT 'student')`,
`CREATE TABLE IF NOT EXISTS components(component_id INT AUTO_INCREMENT PRIMARY KEY,name VARCHAR(120) NOT NULL,category VARCHAR(80) NOT NULL,specifications TEXT,source_project VARCHAR(150),quantity INT NOT NULL DEFAULT 0,available_quantity INT NOT NULL DEFAULT 0,condition_status VARCHAR(30) DEFAULT 'Not Tested',test_notes TEXT,qr_code TEXT)`,
`CREATE TABLE IF NOT EXISTS reservations(reservation_id INT AUTO_INCREMENT PRIMARY KEY,student_id INT NOT NULL,component_id INT NOT NULL,quantity INT NOT NULL,borrow_date DATE NOT NULL,return_date DATE NOT NULL,status VARCHAR(30) DEFAULT 'Pending')`,
`CREATE TABLE IF NOT EXISTS returns(return_id INT AUTO_INCREMENT PRIMARY KEY,reservation_id INT NOT NULL,return_date DATETIME,condition_after_return VARCHAR(30),notes TEXT)`
   ];
   function next(i){if(i===sqls.length)return seedAdmin();con.query(sqls[i],function(e){if(e)throw e;next(i+1);});}
   function seedAdmin(){
    var email=process.env.REUSELAB_ADMIN_EMAIL||'admin@reuselab.com';
    var password=process.env.REUSELAB_ADMIN_PASSWORD||'Admin@123';
    bcrypt.hash(password,10,function(e,hash){
     if(e)throw e;
     con.query("SELECT user_id FROM users WHERE email=?",[email],function(e,rows){
      if(e)throw e;
      if(rows.length){
       con.query("UPDATE users SET role='admin',password=? WHERE user_id=?",[hash,rows[0].user_id],function(e){if(e)throw e;done(email);});
      } else {
       con.query("INSERT INTO users(name,email,password,role) VALUES('ReuseLab Admin',?,?,'admin')",[email,hash],function(e){if(e)throw e;done(email);});
      }
     });
    });
   }
   function done(email){console.log('Database and tables ready.');console.log('Admin email: '+email);console.log('Default admin password: Admin@123');console.log('Change the default password before using this beyond a local demo.');con.end();}
   next(0);
  });
 });
});
