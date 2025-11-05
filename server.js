const express = require('express');
const fs = require('fs');
const path = require('path');
const app = express();
// Serve public static files
app.use(express.static(path.join(__dirname, 'public')));

const bodyParser = require('body-parser');
app.use(bodyParser.urlencoded({ extended: true }));
const session = require('express-session');
app.use(session({
secret: 'mySecretKey',
resave: false,
saveUninitialized: true,
}));


app.set('view engine', 'ejs');
app.set('views', path.join(__dirname,"views"));


var MongoClient = require('mongodb').MongoClient;
var url="mongodb+srv://jiteshbhatia80:root@cluster0.xucmixr.mongodb.net/"
//var url = "mongodb://localhost:27017/";
MongoClient.connect(url)
  .then((db) => {
    dbo = db.db("dbase");
  })
  .catch((err) => {
    console.log('Failed...', err)
    return res.end("The site is under maintenance");
  })


//Define an array of JSON objects of Food Items
itemInfo=[
{id:"h1", name:"Poha", type:"Healthy", price:200},
{id:"h2", name:"Milk Shake", type:"Healthy", price: 100},
{id:"j1", name:"Burger", type:"Junk", price:150},
{id:"j2", name:"Pizza", type:"Junk", price:500},
]


// API: register.
//It receives the data and stores it in the database
app.post('/register', (req, res)=>{
response = {
      name:req.body.name,
      email:req.body.email,
      password:req.body.password,
      credits: 10
   };
dbo.collection("customers").createIndex({email: 1 }, { unique: true });
dbo.collection("customers").insertOne(response)
    .then((resolve)=>{
                        return res.redirect("regSuccess.html");
		      })//end then
    .catch((err)=>{
                    console.log(err);
		    if(err.code==11000)
			{
		    	return res.redirect("emailExists.html");
			}
			else
			{
			return res.redirect("errorPage.html");
			}
				
                  }); //end catch
});

app.post('/login', function (req, res) {
  var q={email:req.body.email, password:req.body.password};
  dbo.collection("customers").find(q).toArray()
.then((resolve)=>{
    if(resolve.length==0){
      res.redirect("loginUnsuccessful.html");
      }
    else{
       req.session.name=resolve[0].name;
       req.session.email=resolve[0].email;
       res.redirect("/showMenu");
	}
})//end then
.catch((err)=>{
	console.log(err);
	res.redirect("errorPage.html");
});//end catch
})


app.get("/showMenu", (req,res)=>{
if(!req.session.email){
res.redirect("errorPage.html");
return;
}
var q={email:req.session.email};
dbo.collection("customers").find(q).toArray()
.then((resolve)=>{
data={
	name:resolve[0].name,
	credits:resolve[0].credits,
	itemInfo: itemInfo,
     };
res.render("loginSuccessful", { data });
return;
})
.catch((err)=>{
console.log(err);
res.redirect("errorPage.html");
return;
});
});

app.post("/order", (req, res) => {
				if(!req.session.email)
					{
					res.redirect('errorPage.html');
					return;
					}
				if(req.session.status)
				{
					delete req.session.status;
				}
				const q={email:req.session.email};
				dbo.collection("customers").find(q).toArray()
				.then((resolve)=>
					{
    						if(resolve.length==0)
						{
	      						res.redirect("errorPage.html");
      						}
    						else
						{
							let selectedItems = req.body.order; // can be a string or array depending on how many selected
    							if (!selectedItems) 
								{
								req.session.status="noItemSelected";
								res.redirect("/orderSummary");
								return;
    								}//end if
						        // Convert single selection into an array for consistent handling
    							if (!Array.isArray(selectedItems)) 
								{
        								selectedItems = [selectedItems];
    								}//end if
							currentCredits=resolve[0].credits;
							let creditsChange = 0; // positive for reward, negative for deduction
							orderData=[];
	    						for (let i = 0; i < selectedItems.length; i++) 
								{
        							var itemId = selectedItems[i];
        							var qty = parseInt(req.body["q_"+itemId]) || 0;
								if (qty > 0) 
									{
									const item = itemInfo.find(m => m.id == itemId);
									orderData.push({name:item.name, type:item.type, price:item.price, q:qty});
									if(item.type == 'Healthy')
									{
										creditsChange = 2 * qty; // award
										currentCredits += creditsChange;			
									}//end if 
									else 
									{
										const costInCredits = 5 * qty;
										if(currentCredits < costInCredits) 
										{
											req.session.status="notEnoughCredits";
											res.redirect("/orderSummary");
											return;
										}//end if
										currentCredits -= costInCredits;
									}//end else
									}//end if
    							}//end for		
							req.session.orderData=orderData;
							req.session.currentCredits=currentCredits;
							dbo.collection("customers").updateOne({email:q.email},{$set:{credits:currentCredits }}); 
							req.session.status="validOrder"; 
							res.redirect("/orderSummary");
						}//end else
				});//end .then
});//End of route

app.get("/orderSummary", (req, res) =>{
if(!req.session.email)
{
res.redirect("errorPage.html");
return;
}
if(req.session.status=="notEnoughCredits"){
data={name:req.session.name};
res.render("notEnoughCredits", { data });
}
else if (req.session.status=="noItemSelected"){
data={name:req.session.name};
res.render("noItemSelected", { data });
}
else{
data={userData:req.session.orderData, credits:req.session.currentCredits, name:req.session.name};
res.render("showOrderSummary", { data });
}
return;
});


app.post('/logout', (req, res) => {
    req.session.destroy();
    res.redirect('loggedOut.html'); // or redirect to home page
});

app.get("/*any", (req,res)=>{
res.redirect("errorPage.html");
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, ()=> console.log('Server started on port', PORT));		    				